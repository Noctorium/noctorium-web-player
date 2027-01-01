import { inLatin } from './_lib/letters.js';
import { tooMany } from './_lib/limit.js';

/*
 * POST {"lines": [...]}: a song's lines in Latin letters, `{"lines": [... or null]}`, each null where the line already
 * is. For every Noctorium app's lyrics. A function of its own, as it carries a Japanese dictionary the player's other
 * requests have no use for. Nothing sent here is kept or logged.
 */

const MOST_LINES = 400;
const MOST_CHARACTERS = 24_000;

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
