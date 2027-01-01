export interface GeniusHit {
  url?: string;
  title?: string;
  artist_names?: string;
  primary_artist?: { name?: string };
}

export interface GeniusPage { url: string; title: string; artist: string }

const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const VERSION = /\b(?:remix|mix|live|acoustic|demo|edit|version|instrumental|cover|slowed|reverb|sped|intro|outro|interlude|skit|part|pt|vol)\b/i;

/** What Genius adds to a name in another script, "Группа крови (Blood Type)": how it is said, or what it means. */
const withoutLatinTwin = (title: string) => title.replace(/^([^\p{Script=Latin}]*\p{L}[^\p{Script=Latin}]*?)\s*\(([^()]*\p{Script=Latin}[^()]*)\)$/u, (all, name, twin) => (VERSION.test(twin) ? all : name));

/** A title without what says who else is on it or which pressing it is; a remix or a live version keeps its name. */
export const bareTitle = (title: string) => withoutLatinTwin(title
  .replace(/\s*[[(](?:feat|ft|with|prod|official|explicit|\d{4} remaster|remaster)\b[^\])]*[\])]/gi, '')
  .replace(/\s+[-–—]\s+(?:\d{4}\s+)?remaster(?:ed)?\b.*$/i, '')
  .replace(/\s+(?:feat|ft)\.?\s.*$/i, '')
  .trim());

const songName = (title: string) => plain(bareTitle(title));

const artistName = (artist: string) => plain(artist.replace(/\s+-\s+Topic$/i, '').replace(/VEVO$/, ''));

/**
 * The page that is [title] by [artist], or null rather than a guess: a translation, a cover and another song of nearly
 * the same name all come back from Genius's search too. `LyricsProviders.kt` in Noctorium-Base keeps to the same rule.
 */
export function bestMatch(hits: GeniusHit[], title: string, artist: string): GeniusPage | null {
  const wantedTitle = songName(title);
  const wantedArtist = artistName(artist);
  if (!wantedTitle || !wantedArtist) return null;
  for (const hit of hits) {
    if (!hit.url?.startsWith('https://genius.com/') || !hit.title) continue;
    const by = [hit.primary_artist?.name, hit.artist_names].flatMap((name) => (name ? [artistName(name)] : []));
    const same = by.some((name) => name && (` ${name} `.includes(` ${wantedArtist} `) || ` ${wantedArtist} `.includes(` ${name} `)));
    if (same && songName(hit.title) === wantedTitle) return { url: hit.url, title: hit.title, artist: hit.artist_names ?? hit.primary_artist?.name ?? '' };
  }
  return null;
}