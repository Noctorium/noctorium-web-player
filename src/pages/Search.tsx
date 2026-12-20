import { UsersResults } from './People';
import { useEffect, useState } from 'react';
import { Play, Search as SearchIcon, User } from '../icons';
import { send, usePart } from '../live';
import { useRoute, go } from '../router';
import { bigArtwork, cls, isArtist, opensReleases, playlistKind, providerName } from '../util';
import { Badge, Cover, Empty, Spinner } from '../components/Common';
import { PlaylistCard, Shelf } from '../components/Cards';
import { TrackList } from '../components/Tracks';
import type { Playlist as PlaylistState, Search as SearchState } from '../types';
import { HOSTED } from '../mode';
import { openArtist } from '../artists';
import { parse as parseBangs } from '../base/searchBangs';
import { findTikTok, FROM_TIKTOK } from '../songFind';
import { SearchBox } from '../components/SearchBox';

/**
 * A TikTok link in Search: its song found (TikTok's name for the sound, then Shazam on the sound itself) and put in
 * "From TikTok" -- or, where Noctorium can keep it, a sound nobody knows saved under a name the listener gives it.
 */
function TikTokCard({ query }: { query: string }) {
  const tikTok = usePart('tikTok') ?? { at: 'idle' as const };
  const [name, setName] = useState('');
  useEffect(() => { if (tikTok.at === 'naming') setName((tikTok.caption ?? '').split('#')[0].trim().slice(0, 60)); }, [tikTok.at, tikTok.caption]);
  const link = findTikTok(query)!;
  return (
    <section className="card" style={{ background: 'var(--card)', padding: 20, marginTop: 18, maxWidth: 640 }}>
      <h2 style={{ marginTop: 0 }}>TikTok</h2>
      {tikTok.at === 'idle' && (<>
        <p className="muted">Its song is found and put in “{FROM_TIKTOK}”.</p>
        <button className="button primary" onClick={() => send('openTikTok', { link })}>Find its song</button>
      </>)}
      {tikTok.at === 'working' && <p className="muted"><Spinner /> {tikTok.text}</p>}
      {tikTok.at === 'naming' && (<>
        <p className="muted">Nobody knows this sound, so it was kept as it is. What should it be called?</p>
        <input className="field" value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} />
        <div className="chips" style={{ marginTop: 10 }}>
          <button className="button" onClick={() => send('clearTikTok')}>Throw away</button>
          <button className="button primary" onClick={() => send('keepTikTokSound', { name })}>Keep it</button>
        </div>
      </>)}
      {tikTok.at === 'done' && tikTok.track && (<>
        <p>{tikTok.text}</p>
        <div className="chips">
          <button className="button" onClick={() => send('addToQueue', { track: tikTok.track })}>Add to queue</button>
          <button className="button primary" onClick={() => send('play', { track: tikTok.track, list: [tikTok.track], origin: 'SEARCH' })}><Play size={14} /> Play</button>
        </div>
      </>)}
      {tikTok.at === 'failed' && (<>
        <p>{tikTok.text}</p>
        <button className="button primary" onClick={() => send('openTikTok', { link })}>Try again</button>
      </>)}
    </section>
  );
}

/**
 * Bandcamp, Spotify, VK, Apple Music, Deezer and Tidal are read by Noctorium itself, so the hosted player, which has
 * none behind it, searches the other two.
 */
const modes: [SearchState['mode'], string][] = HOSTED
  ? [['HYBRID', 'Both'], ['YOUTUBE_MUSIC', 'YouTube Music'], ['SOUNDCLOUD', 'SoundCloud'], ['YOUTUBE_VIDEO', 'YouTube videos']]
  : [
    ['HYBRID', 'All'], ['YOUTUBE_MUSIC', 'YouTube Music'], ['SOUNDCLOUD', 'SoundCloud'], ['YOUTUBE_VIDEO', 'YouTube videos'],
    ['BANDCAMP', 'Bandcamp'], ['SPOTIFY', 'Spotify'], ['VK', 'VK Music'], ['APPLE_MUSIC', 'Apple Music'], ['DEEZER', 'Deezer'],
    ['TIDAL', 'Tidal'],
  ];

/** Laid out as Noctorium's desktop app, which has no top bar: the page's own title and box above what was found. */
export function Search() {
  if (!usePart('settings')?.desktopApp) return <Found />;
  return (
    <>
      <h1 className="page-title">Search</h1>
      <div className="desktop-search">
        <SearchBox autoFocus placeholder={HOSTED
          ? 'Artists, songs, albums and playlists, or !ytm, !sc for one service'
          : 'Artists, songs, albums and playlists, or !ytm, !sc, !sp, !bc, !vk, !am, !dz, !td for one service'} />
      </div>
      <Found />
    </>
  );
}

function Found() {
  const route = useRoute();
  const search = usePart('search');
  const account = usePart('account');
  const query = route.query.get('q') ?? '';

  useEffect(() => {
    if (query && query !== search?.query) send('search', { query });
  }, [query]);

  // A bang chooses the service for this search, whatever the chips say; one alone has chosen it and asked nothing.
  const bang = parseBangs(query);
  const active = search?.activeSearchMode ?? bang.bang?.mode ?? search?.mode;
  const activeName = modes.find(([mode]) => mode === active)?.[1] ?? (active === 'HYBRID' ? 'All' : providerName[active as keyof typeof providerName] ?? active);
  if (!query) {
    return (
      <Empty icon={<SearchIcon size={44} />} title="Find something to play">{HOSTED ? 'Both services at once — or paste a link from either.' : 'Every service at once — or paste a link from any of them.'}</Empty>
    );
  }
  if (findTikTok(query)) return <TikTokCard query={query} />;
  if (bang.bang && !bang.query.trim()) {
    return <Empty icon={<SearchIcon size={44} />} title={`${bang.bang.typed}: ${active === 'HYBRID' ? 'every service' : activeName}`}>Now type what to look for there.</Empty>;
  }
  const top = search?.tracks[0];
  // Bandcamp's, Spotify's, Apple Music's, Deezer's and Tidal's albums and artists come as playlists, which is how they
  // open, and are shown as what they are; their playlists are playlists still. The albums and artists come a second
  // time as bare names in `albums` and `artists`, which are left out for them.
  const release = (p: PlaylistState) => opensReleases(p.provider) && !isArtist(p) && playlistKind(p) !== 'Playlist';
  const playlists = search?.playlists.filter((p) => !release(p) && !isArtist(p)) ?? [];
  const releases = search?.playlists.filter(release) ?? [];
  const bands = search?.playlists.filter(isArtist) ?? [];
  const albums = search?.albums.filter((a) => !opensReleases(a.provider)) ?? [];
  // Only the artists who are who was searched for: the services list anybody near the words -- "odesza" brought BRONSON.
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^the /, '').replace(/ topic$/, '').trim();
  const words = plain(bang.query || query);
  const artists = search?.artists
    .filter((a) => !opensReleases(a.provider))
    .filter((a) => { const name = plain(a.name); return !!name && (words.includes(name) || name.includes(words)); }) ?? [];
  const nothing = !search?.tracks.length && !search?.playlists.length && !search?.albums.length && !search?.artists.length;
  // Everything, or playlists alone: what the search looks for.
  const kind = search?.kind ?? 'MUSIC';
  const kinds = (
    <div className="chips kind-chips" style={{ marginTop: 14 }}>
      {/* Users: people on Noctorium, which needs an account with people. */}
      {([['MUSIC', 'Everything'], ['PLAYLISTS', 'Playlists'], ['LYRICS', 'Lyrics'], ...(account?.username ? [['USERS', 'Users']] as const : [])] as const).map(([name, label]) => (
        <button key={name} className={cls('chip', kind === name && 'on')} onClick={() => send('searchKind', { kind: name })}>{label}</button>
      ))}
    </div>
  );
  if (kind === 'USERS') {
    return (
      <>
        {kinds}
        <UsersResults />
      </>
    );
  }
  if (kind === 'PLAYLISTS') {
    return (
      <>
        {kinds}
        <div className="chips" style={{ marginTop: 8 }}>
          {modes.map(([mode, label]) => (
            <button key={mode} className={cls('chip', active === mode && 'on')} disabled={!!bang.bang && active !== mode} onClick={() => send('searchMode', { mode })}>{label}</button>
          ))}
          {search?.loading && <Spinner />}
        </div>
        {search?.playlists.length ? (
          <section>
            <h2 className="shelf-title">Playlists</h2>
            <p className="shelf-subtitle">“{bang.query || query}”</p>
            <div className="grid">{search.playlists.map((p) => <PlaylistCard key={p.key} playlist={p} />)}</div>
          </section>
        ) : search && !search.loading && search.query === query ? (
          <Empty icon={<SearchIcon size={44} />} title={`No playlists for “${query}”`}>Try other words, or another service.</Empty>
        ) : null}
      </>
    );
  }
  return (
    <>
      {kinds}
      {/* A line of the words is looked for in YouTube Music's songs, whatever service is chosen. */}
      <div className="chips" style={{ marginTop: 8 }}>
        {kind === 'LYRICS' ? <span className="muted">Type a line of the words; YouTube Music finds the song.</span> : modes.map(([mode, label]) => (
          <button key={mode} className={cls('chip', active === mode && 'on')} disabled={!!bang.bang && active !== mode} onClick={() => send('searchMode', { mode })}>{label}</button>
        ))}
        {search?.loading && <Spinner />}
      </div>
      {bang.bang && kind !== 'LYRICS' && (
        <p className="shelf-subtitle bang-note">
          <b>{bang.bang.typed}</b> in the search box chose {active === 'HYBRID' ? 'every service' : activeName} for this search; take it out to choose here.
        </p>
      )}
      {top && (
        <section className="top-result">
          <div className="card" style={{ background: 'var(--card)', padding: 20, margin: 0 }} role="button" tabIndex={0}
            onClick={() => send('play', { track: top, list: search!.tracks, origin: 'SEARCH' })}>
            <Cover url={bigArtwork(top.artworkUrl, 352)} className="" />
            <h2 style={{ margin: '16px 0 4px', fontSize: 24 }} className="ellipsis">{top.title}</h2>
            <div className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Badge provider={top.provider} /> <span className="ellipsis">{top.artistLine}</span></div>
            <div style={{ marginTop: 14 }}><span className="play-fab" style={{ width: 48, height: 48 }}><Play size={20} fill="currentColor" /></span></div>
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 className="shelf-title" style={{ marginTop: 0 }}>Tracks</h2>
            <TrackList tracks={search!.tracks.slice(0, 6)} context={{ kind: 'list', origin: 'SEARCH' }} numbered={false} compact />
          </div>
        </section>
      )}
      {search && search.tracks.length > 6 && (
        <>
          <h2 className="shelf-title">More tracks</h2>
          <TrackList tracks={search.tracks.slice(6)} context={{ kind: 'list', origin: 'SEARCH' }} startIndex={6} />
        </>
      )}
      {playlists.length ? <Shelf title="Playlists">{playlists.map((p) => <PlaylistCard key={p.key} playlist={p} />)}</Shelf> : null}
      {releases.length || albums.length ? (
        <Shelf title="Albums">
          {releases.map((p) => <PlaylistCard key={p.key} playlist={p} />)}
          {albums.map((a) => (
            <div key={a.id} className="card" role="button" tabIndex={0} onClick={() => {
              // The hosted player opens an album as the playlist YouTube Music keeps of its songs.
              if (HOSTED) { send('openPlaylist', { key: a.id }); go(`/playlist/${encodeURIComponent(a.id)}`); }
              else go(`/search?q=${encodeURIComponent(`${a.title} ${a.artists[0]?.name ?? ''}`.trim())}`);
            }}>
              <Cover url={bigArtwork(a.artworkUrl, 352)} />
              <div className="card-title ellipsis">{a.title}</div>
              <div className="card-sub ellipsis">{a.artists.map((x) => x.name).join(', ') || providerName[a.provider]}</div>
            </div>
          ))}
        </Shelf>
      ) : null}
      {bands.length || artists.length ? (
        <Shelf title="Artists">
          {bands.map((p) => <PlaylistCard key={p.key} playlist={p} />)}
          {artists.map((a) => (
            <div key={`${a.provider}:${a.id}`} className="card" role="button" tabIndex={0} style={{ textAlign: 'center' }} onClick={() => openArtist(a)}>
              <div className="cover" style={{ borderRadius: '50%', display: 'grid', placeItems: 'center' }}><User size={52} className="faint" /></div>
              <div className="card-title ellipsis">{a.name}</div>
              <div className="card-sub">{providerName[a.provider]}</div>
            </div>
          ))}
        </Shelf>
      ) : null}
      {search && !search.loading && search.query === query && nothing && (
        <Empty icon={<SearchIcon size={44} />} title={`Nothing for “${query}”`}>{HOSTED ? 'Try fewer words, or the other service.' : 'Try fewer words, or another service.'}</Empty>
      )}
    </>
  );
}
