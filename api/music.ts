import { interleave, Upstream, type Locale } from './_lib/common.js';
import * as soundcloud from './_lib/soundcloud.js';
import * as youtube from './_lib/youtube.js';
import * as shazam from './_lib/shazam.js';
import * as tiktok from './_lib/tiktok.js';

/*
 * The hosted player's one function: what a page cannot ask YouTube Music or SoundCloud itself, because neither
 * answers another site's page. It answers in the page's own shapes (src/types.ts), and only ever with lists
 * and addresses -- never audio, which the listener's browser fetches from the services directly.
 *
 *   ?op=search&q=…&mode=HYBRID|YOUTUBE_MUSIC|SOUNDCLOUD|YOUTUBE_VIDEO
 *   ?op=home
 *   ?op=playlist&key=yt:<id> | sc:pl:<id> | sc:sys:<urn> | sc:url:<address>
 *   ?op=radio&key=<provider>:<id>
 *   ?op=stream&id=<SoundCloud track id>[&progressive=1, a plain MP3 even for a long track]
 *   ?op=link&url=<a YouTube, YouTube Music or SoundCloud address>
 *   ?op=tiktok&url=<a TikTok video>, and ?op=tiktokaudio&url=<the same> for its sound
 *
 * hl and gl, from the browser's language, say which language and which country's catalogue to ask for.
 */

function json(body: unknown, maxAge: number, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // The same search from anyone is the same answer, so the edge keeps it a while.
      'Cache-Control': maxAge > 0 ? `public, max-age=60, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 6}` : 'no-store',
    },
  });
}

function locale(url: URL): Locale {
  const hl = url.searchParams.get('hl') ?? 'en';
  const gl = url.searchParams.get('gl') ?? 'US';
  return {
    hl: /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(hl) ? hl : 'en',
    gl: /^[A-Z]{2}$/.test(gl) ? gl : 'US',
  };
}

function youTubeId(address: URL): string | undefined {
  if (address.hostname === 'youtu.be') return address.pathname.slice(1).split('/')[0] || undefined;
  return address.searchParams.get('v') ?? /^\/(shorts|embed|live)\/([\w-]{11})/.exec(address.pathname)?.[2] ?? undefined;
}

async function link(text: string, where: Locale) {
  const address = new URL(/^https?:\/\//.test(text) ? text : `https://${text}`);
  const host = address.hostname.replace(/^(www|m)\./, '');
  // A TikTok's song, for Noctorium Lite and the iPhone app, which play what a link gives them.
  if (tiktok.isTikTok(address.toString())) {
    const sound = await tiktok.open(address.toString());
    if (sound.original) throw new Upstream('That TikTok uses an original sound. The full Noctorium app can work out its song');
    const found = (await youtube.search(`${sound.author} ${sound.title}`.trim(), false, where)).tracks[0];
    if (!found) throw new Upstream(`YouTube Music has no “${sound.title}”`);
    return { track: found };
  }
  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') return soundcloud.resolve(address.toString());
  if (host === 'music.youtube.com' || host === 'youtube.com' || host === 'youtu.be') {
    const list = address.searchParams.get('list');
    const video = youTubeId(address);
    // A song opened from a playlist plays the song; the playlist link on its own opens the playlist.
    if (video) {
      const found = await youtube.single(video, where);
      if (!found) throw new Upstream('YouTube has no such video');
      return { track: found };
    }
    if (list) return { playlist: { key: `yt:${list}` } };
    const browse = /^\/browse\/(MPRE[\w-]+)/.exec(address.pathname)?.[1];
    if (browse) {
      const id = await youtube.albumPlaylist(browse, where);
      if (id) return { playlist: { key: `yt:${id}` } };
    }
  }
  throw new Upstream('Noctorium opens YouTube, YouTube Music, SoundCloud and TikTok links');
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const where = locale(url);
  try {
    switch (url.searchParams.get('op')) {
      case 'search': {
        const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
        if (!q) return json({ tracks: [], playlists: [], albums: [], artists: [] }, 3600);
        const mode = url.searchParams.get('mode') ?? 'HYBRID';
        // Playlists only: each service's own Playlists tab.
        if (url.searchParams.get('kind') === 'PLAYLISTS') {
          const [yt, sc] = await Promise.allSettled([
            mode === 'SOUNDCLOUD' ? Promise.resolve([]) : youtube.searchPlaylists(q, where),
            mode === 'YOUTUBE_MUSIC' || mode === 'YOUTUBE_VIDEO' ? Promise.resolve([]) : soundcloud.searchPlaylists(q),
          ]);
          if (yt.status === 'rejected' && sc.status === 'rejected') throw yt.reason;
          const playlists = interleave(yt.status === 'fulfilled' ? yt.value : [], sc.status === 'fulfilled' ? sc.value : []);
          return json({ tracks: [], playlists, albums: [], artists: [] }, 900);
        }
        if (mode === 'SOUNDCLOUD') return json({ ...(await soundcloud.search(q)), albums: [] }, 900);
        if (mode === 'YOUTUBE_MUSIC' || mode === 'YOUTUBE_VIDEO') return json(await youtube.search(q, mode === 'YOUTUBE_VIDEO', where), 900);
        // Both: whichever answers, side by side, so one service being down still leaves the other.
        const [yt, sc] = await Promise.allSettled([youtube.search(q, false, where), soundcloud.search(q)]);
        if (yt.status === 'rejected' && sc.status === 'rejected') throw yt.reason;
        const a = yt.status === 'fulfilled' ? yt.value : { tracks: [], playlists: [], albums: [], artists: [] };
        const b = sc.status === 'fulfilled' ? sc.value : { tracks: [], playlists: [], artists: [] };
        return json({
          tracks: interleave(a.tracks, b.tracks),
          playlists: interleave(a.playlists, b.playlists),
          albums: a.albums,
          artists: interleave(a.artists, b.artists),
        }, 900);
      }
      // An artist's page besides their songs: their most played, and their albums and playlists, row by row.
      case 'artist': {
        const provider = url.searchParams.get('provider') ?? '';
        const name = (url.searchParams.get('name') ?? '').trim().slice(0, 200);
        const profile = url.searchParams.get('profile') ?? '';
        if (provider === 'SOUNDCLOUD' && /^https:\/\/soundcloud\.com\/[^/?#]+$/.test(profile)) {
          const found = await soundcloud.collections(profile);
          const rows = [
            ...(found.albums.length ? [{ title: 'Albums', playlists: found.albums }] : []),
            ...(found.playlists.length ? [{ title: 'Playlists', playlists: found.playlists }] : []),
          ];
          return json({ popular: found.popular.slice(0, 5), rows }, 1800);
        }
        if ((provider === 'YOUTUBE_MUSIC' || provider === 'YOUTUBE_VIDEO') && name) {
          const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/ topic$/, '').trim();
          const [albums, lists] = await Promise.all([youtube.searchAlbums(name, where).catch(() => []), youtube.searchPlaylists(name, where).catch(() => [])]);
          const theirAlbums = albums.filter((a) => a.artists.some((x) => plain(x.name) === plain(name))).map((a) => ({
            key: a.id, id: a.id.replace(/^yt:/, ''), title: a.title, provider: a.provider, ownerName: a.artists.map((x) => x.name).join(', '),
            artworkUrl: a.artworkUrl, editable: false,
          }));
          const theirLists = lists.filter((p) => p.ownerName && plain(p.ownerName) === plain(name));
          const rows = [
            ...(theirAlbums.length ? [{ title: 'Albums', playlists: theirAlbums }] : []),
            ...(theirLists.length ? [{ title: `Playlists by ${name}`, playlists: theirLists }] : []),
          ];
          return json({ popular: [], rows }, 1800);
        }
        return json({ popular: [], rows: [] }, 3600);
      }
      case 'home': {
        const [yt, sc] = await Promise.allSettled([youtube.home(where), soundcloud.home()]);
        if (yt.status === 'rejected' && sc.status === 'rejected') throw yt.reason;
        const sections = [...(yt.status === 'fulfilled' ? yt.value : []), ...(sc.status === 'fulfilled' ? sc.value : [])];
        return json({ sections }, 1800);
      }
      case 'playlist': {
        const key = url.searchParams.get('key') ?? '';
        if (key.startsWith('yt:')) return json(await youtube.playlist(key.slice(3), where), 900);
        if (key.startsWith('sc:')) return json(await soundcloud.playlist(key.slice(3)), 900);
        throw new Upstream('No such playlist');
      }
      case 'radio': {
        const key = url.searchParams.get('key') ?? '';
        const [provider, ...rest] = key.split(':');
        const id = rest.join(':');
        if (provider === 'SOUNDCLOUD') return json({ tracks: await soundcloud.radio(id) }, 3600);
        if (provider === 'YOUTUBE_MUSIC' || provider === 'YOUTUBE_VIDEO') return json({ tracks: await youtube.radio(id, where) }, 3600);
        throw new Upstream('No radio for that');
      }
      case 'stream': {
        const id = url.searchParams.get('id') ?? '';
        if (!/^\d+$/.test(id)) throw new Upstream('No such track');
        // Signed addresses last a couple of hours; never hand out one somebody else was given earlier.
        return json(await soundcloud.stream(id, url.searchParams.get('progressive') === '1'), 0);
      }
      // A TikTok video's sound, and YouTube Music's best match when it is a song TikTok knows by name.
      case 'tiktok': {
        const sound = await tiktok.open((url.searchParams.get('url') ?? '').trim());
        const track = sound.original ? undefined
          : (await youtube.search(`${sound.author} ${sound.title}`.trim(), false, where).catch(() => undefined))?.tracks[0];
        return json({ sound: { title: sound.title, author: sound.author, original: sound.original, caption: sound.caption, audio: !!sound.audioUrl }, track }, 0);
      }
      // That video's sound only, for the page to put to Shazam: never any other address.
      case 'tiktokaudio': return await tiktok.audio((url.searchParams.get('url') ?? '').trim());
      case 'link': {
        const text = (url.searchParams.get('url') ?? '').trim();
        if (!text) throw new Upstream('Paste a link');
        return json(await link(text, where), 600);
      }
      default:
        return json({ error: 'Unknown request' }, 0, 400);
    }
  } catch (error) {
    const message = error instanceof Upstream ? error.message
      : error instanceof Error && error.name === 'TimeoutError' ? 'The service took too long to answer'
        : 'The service could not be reached';
    if (!(error instanceof Upstream)) console.error(error);
    return json({ error: message }, 0, 502);
  }
}

/**
 * Song Find (POST ?op=songfind): twelve seconds or less of what the page's microphone heard, 16 kHz mono 16-bit
 * little-endian, as the body. The fingerprint is made here and only it goes to Shazam; the sound is kept nowhere.
 * The song comes back with YouTube Music's best match for it, to play.
 */
export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.searchParams.get('op') !== 'songfind') return json({ error: 'Unknown request' }, 0, 400);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > shazam.SAMPLE_RATE * 2 * 12 + 2) return json({ error: 'More than twelve seconds' }, 0, 413);
  // Copied, so the samples start on a whole 16-bit boundary whatever offset the body came at.
  const samples = new Int16Array(body.slice(0, body.length - (body.length % 2)).buffer);
  try {
    const song = await shazam.identify(samples);
    if (!song) return json({}, 0);
    const found = await youtube.search(`${song.artist} ${song.title}`.trim(), false, locale(url)).catch(() => undefined);
    return json({ song, track: found?.tracks[0] }, 0);
  } catch (error) {
    console.error(error);
    return json({ error: 'Shazam could not be reached' }, 0, 502);
  }
}
