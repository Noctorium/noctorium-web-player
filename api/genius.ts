import { bareTitle, bestMatch, type GeniusHit } from './_lib/genius.js';
import { tooMany } from './_lib/limit.js';

/*
 * POST {"title", "artist"}: the address of a song's page on Genius, `{"page": {url, title, artist} or null}`, for the apps
 * that show that page in their lyrics panel. Only where it is, never its words. Here rather than in the apps because
 * Genius's search wants a key (GENIUS_ACCESS_TOKEN), which no app could keep to itself. Without one, no page is ever
 * found, and the apps show Genius's own search. Nothing asked here is kept or logged, which
 * is also why it is a POST: an address with the song in it would be in the hosting's request logs.
 */

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  if (tooMany(request)) return reply({ error: 'Too many songs at once. Try again in a minute.' }, 429);
  const asked = (await request.json().catch(() => null)) as { title?: unknown; artist?: unknown } | null;
  const title = typeof asked?.title === 'string' ? asked.title.trim() : '';
  const artist = typeof asked?.artist === 'string' ? asked.artist.trim() : '';
  if (!title || !artist || title.length > 300 || artist.length > 300) return reply({ error: 'Send the title and the artist.' }, 400);
  const key = process.env.GENIUS_ACCESS_TOKEN?.trim();
  if (!key) return reply({ page: null });
  try {
    const found = await fetch(`https://api.genius.com/search?q=${encodeURIComponent(`${artist} ${bareTitle(title) || title}`)}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!found.ok) throw new Error(`Genius answered ${found.status}`);
    const said = (await found.json()) as { response?: { hits?: { result?: GeniusHit }[] } };
    return reply({ page: bestMatch(said.response?.hits?.flatMap((hit) => hit.result ?? []) ?? [], title, artist) });
  } catch (error) {
    // The error alone: never the song.
    console.error('genius:', error instanceof Error ? error.message : 'failed');
    return reply({ error: 'Genius could not be asked.' }, 502);
  }
}