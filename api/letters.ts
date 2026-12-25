import { inLatin } from './_lib/letters.js';

/*
 * POST {"lines": [...]}: a song's lines in Latin letters, `{"lines": [... or null]}`, each null where the line already
 * is. For every Noctorium app's lyrics. A function of its own, as it carries a Japanese dictionary the player's other
 * requests have no use for. Nothing sent here is kept or logged.
 */

const MOST_LINES = 400;
const MOST_CHARACTERS = 24_000;

const EACH_MINUTE = 40;
const asked = new Map<string, { since: number; count: number }>();
/** shortcut: counted by each running copy of this function, not all together; move it to a shared store if it is abused. */
function tooMany(request: Request): boolean {
  const who = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const now = Date.now();
  if (asked.size > 5000) asked.clear();
  const seen = asked.get(who);
  if (!seen || now - seen.since > 60_000) {
    asked.set(who, { since: now, count: 1 });
    return false;
  }
  return ++seen.count > EACH_MINUTE;
}

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  if (tooMany(request)) return reply({ error: 'Too many songs at once. Try again in a minute.' }, 429);
  const body = (await request.json().catch(() => null)) as { lines?: unknown } | null;
  const lines = body?.lines;
  if (!Array.isArray(lines) || !lines.every((line) => typeof line === 'string')) return reply({ error: 'Send the lines as a list.' }, 400);
  if (lines.length > MOST_LINES || lines.reduce((total: number, line: string) => total + line.length, 0) > MOST_CHARACTERS) return reply({ error: 'That is too long for a song.' }, 413);
  try {
    return reply({ lines: await inLatin(lines) });
  } catch (error) {
    // The error alone: never the words.
    console.error('letters:', error instanceof Error ? error.message : 'failed');
    return reply({ error: 'The letters could not be worked out.' }, 500);
  }
}
