import { afterEach, expect, test, vi } from 'vitest';
import { POST } from '../api/genius';
import { bestMatch } from '../api/_lib/genius';

const hit = (title: string, artist: string, names = artist) => ({ url: `https://genius.com/${encodeURIComponent(`${artist}-${title}`)}`, title, artist_names: names, primary_artist: { name: artist } });
let who = 0;
const ask = (asked: unknown, from = `1.1.1.${++who}`) => POST(new Request('https://x.invalid/api/genius', { method: 'POST', body: JSON.stringify(asked), headers: { 'x-forwarded-for': from } }));
const song = { title: 'Midnight City', artist: 'M83' };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test('the song itself is taken, not a translation, a cover or a longer name', () => {
  const hits = [hit('Midnight City (Deutsche Übersetzung)', 'Genius Translations'), hit('Midnight City', 'Someone Else'), hit('Midnight City Lights', 'M83'), hit('Midnight City', 'M83')];
  expect(bestMatch(hits, 'Midnight City', 'M83')?.url).toBe(hits[3].url);
  expect(bestMatch(hits.slice(0, 3), 'Midnight City', 'M83')).toBeNull();
});

test('guests, remasters, accents and channel names do not get in the way, a remix does', () => {
  expect(bestMatch([hit('Déjà Vu', 'Beyoncé', 'Beyoncé (Ft. JAY-Z)')], 'Deja Vu (feat. JAY-Z)', 'Beyonce - Topic')).not.toBeNull();
  expect(bestMatch([hit('Heroes', 'David Bowie')], 'Heroes - 2017 Remaster', 'David Bowie')).not.toBeNull();
  expect(bestMatch([hit('Intro', 'The xx')], 'Intro (Some Remix)', 'The xx')).toBeNull();
});

test('a name in another script is the same song with its Latin twin, and not in another version', () => {
  expect(bestMatch([hit('Группа крови (Blood Type)', 'Кино (Kino)')], 'Группа крови', 'Кино')).not.toBeNull();
  expect(bestMatch([hit('夜に駆ける (Racing Into The Night)', 'YOASOBI')], '夜に駆ける', 'YOASOBI')).not.toBeNull();
  expect(bestMatch([hit('Группа крови (Live)', 'Кино (Kino)')], 'Группа крови', 'Кино')).toBeNull();
  expect(bestMatch([hit('Intro (Something Else)', 'The xx')], 'Intro', 'The xx')).toBeNull();
});

test('only pages of Genius are handed on', () => {
  expect(bestMatch([{ ...hit('Intro', 'The xx'), url: 'https://genius.com.evil.invalid/x' }], 'Intro', 'The xx')).toBeNull();
});

test('asks Genius with the key and says only where the page is', async () => {
  vi.stubEnv('GENIUS_ACCESS_TOKEN', 'k');
  const fetched = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ response: { hits: [{ result: { ...hit('Midnight City', 'M83'), lyrics: 'no' } }] } }));
  vi.stubGlobal('fetch', fetched);
  const reply = await ask(song);
  expect(await reply.json()).toEqual({ page: { url: 'https://genius.com/M83-Midnight%20City', title: 'Midnight City', artist: 'M83' } });
  expect((fetched.mock.calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer k');
  await ask({ title: 'Get Lucky (feat. Pharrell Williams)', artist: 'Daft Punk' });
  expect(decodeURIComponent(fetched.mock.calls[1][0])).toMatch(/q=Daft Punk Get Lucky$/);
});

test('without a key nothing is asked and nothing is found', async () => {
  vi.stubEnv('GENIUS_ACCESS_TOKEN', '');
  const fetched = vi.fn();
  vi.stubGlobal('fetch', fetched);
  expect(await (await ask(song)).json()).toEqual({ page: null });
  expect(fetched).not.toHaveBeenCalled();
});

test('Genius down, half a question and too many questions', async () => {
  vi.stubEnv('GENIUS_ACCESS_TOKEN', 'k');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
  expect((await ask(song)).status).toBe(502);
  expect((await ask({ title: 'x' })).status).toBe(400);
  expect((await ask(null)).status).toBe(400);
  let last = 200;
  for (let i = 0; i < 41; i++) last = (await ask({ title: 'x' }, '9.9.9.9')).status;
  expect(last).toBe(429);
});