import { foreign } from './letters';
import { expect, test, vi } from 'vitest';
import { POST } from '../api/letters';
import { inLatin } from '../api/_lib/letters';

// The Japanese dictionary is read from the disk once, which a busy machine takes a while over.
vi.setConfig({ testTimeout: 30_000 });

const one = async (line: string) => (await inLatin([line]))[0];

test('Latin lines, and lines with no words, are left alone', async () => {
  expect(await inLatin(['Hello there', '', '♪ ♪', 'Café déjà vu', '3, 2, 1'])).toEqual([null, null, null, null, null]);
});

test('Japanese as it is said, particles and doubled consonants too', async () => {
  expect(await one('今日は空がきれいだ')).toBe('kyou wa sora ga kireida');
  expect(await one('学校へ行った')).toBe('gakkou e itta');
  expect(await one('水を飲む')).toBe('mizu o nomu');
});

test('a line of kanji alone is Japanese in a Japanese song and Chinese in a Chinese one', async () => {
  expect((await inLatin(['空がきれい', '東京']))[1]).toBe('toukyou');
  expect(await one('北京')).toBe('běi jīng');
});

test('Korean, Russian and Greek', async () => {
  expect((await one('안녕하세요'))?.toLowerCase()).toBe('annyeonghaseyo');
  expect(await one('Сегодня хорошая погода')).toBe('Segodnya khoroshaya pogoda');
  expect(await one('Καλημέρα')).toMatch(/^Kalim[eé]ra$/);
});

test('the Latin words in a mixed line stay as they are', async () => {
  expect(await one('Baby, 사랑해 tonight')).toMatch(/^Baby, saranghae tonight$/i);
});

test('the request is checked before any work is done', async () => {
  const ask = (body: string) => POST(new Request('http://localhost/api/letters', { method: 'POST', body }));
  expect((await ask('nope')).status).toBe(400);
  expect((await ask(JSON.stringify({ lines: [1] }))).status).toBe(400);
  expect((await ask(JSON.stringify({ lines: Array(401).fill('а') }))).status).toBe(413);
  expect((await ask(JSON.stringify({ lines: ['а'.repeat(24_001)] }))).status).toBe(413);
  expect(await (await ask(JSON.stringify({ lines: ['Привет', 'Hi'] }))).json()).toEqual({ lines: ['Privet', null] });
  let last = 200;
  for (let i = 0; i < 45; i++) last = (await ask(JSON.stringify({ lines: [] }))).status;
  expect(last).toBe(429);
});

test('is offered only for lines that are not in Latin letters', () => {
  expect(foreign('café naïve - 123!')).toBe(false);
  for (const line of ['Привет', '君の名は', '사랑 love', 'Γειά']) expect(foreign(line)).toBe(true);
});
