import { describe, expect, it } from 'vitest';
import { sung } from './karaoke';
import { fromLrc } from './hosted/lyrics';

// The same cases as Base's KaraokeTest, so the words fill alike.
describe('karaoke', () => {
  it('spreads the line over its words', () => {
    const line = { text: 'ab cd', startMs: 1000 };
    expect(sung(line, 3000, 500)).toBe(0);
    expect(sung(line, 3000, 1400)).toBe(1);
    expect(sung(line, 3000, 1760)).toBe(3);
    expect(sung(line, 3000, 2600)).toBe(5);
    expect(sung({ text: 'unsynced' }, undefined, 5000)).toBe(0);
  });

  it('takes word times from enhanced LRC', () => {
    const { lines } = fromLrc('[00:10.00]<00:10.00>Hello <00:11.00>bright <00:13.50>world\n[00:15.00]Next');
    expect(lines[0].text).toBe('Hello bright world');
    expect(lines[0].words).toEqual([10000, 11000, 13500]);
    expect(lines[1].words).toBeUndefined();
    expect(sung(lines[0], 15000, 10500)).toBe(2);
    expect(sung(lines[0], 15000, 11000)).toBe(6);
    expect(sung(lines[0], 15000, 13499)).toBe(11);
    expect(sung(lines[0], 15000, 13950)).toBe(15);
    expect(sung(lines[0], 15000, 14400)).toBe(18);
  });
});
