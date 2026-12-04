import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { background, bottom, layout, wrap } from './shareCard';

const link = 'https://music.youtube.com/watch?v=abcdefghijk';

describe('share card, as Base lays it out', () => {
  it('puts things where Base does', () => {
    const card = layout('Awake', 'Tycho', 'and the light comes in', link, '#3355ff');
    expect(card.title).toMatchObject({ lines: ['Awake'], size: 76, top: 1080 });
    expect(card.artist.top).toBe(bottom(card.title) + 12);
    expect(card.lyric.lines).toEqual(['“and the light comes in”']);
    expect(card.qr).toEqual({ x: 764, y: 1604, width: 220, height: 220 });
  });

  it('keeps white writing readable and a long title in three lines', () => {
    for (const colour of ['#ffff00', '#ffffff', '#00ff88', undefined]) {
      const [top] = background(colour);
      expect(contrastRatio('#ffffff', top)).toBeGreaterThanOrEqual(4.5);
    }
    expect(background('#101010')[0]).toBe('#101010');
    const card = layout('A Very Long Song Title That Goes On And On Well Past Two Lines Of The Card And Then Some More', 'X', undefined, link);
    expect(card.title.size).toBe(60);
    expect(card.title.lines.at(-1)!.endsWith('…')).toBe(true);
  });

  it('wraps as Base wraps', () => {
    expect(wrap('one two three', 100, 20, 5)).toEqual(['one two', 'three']);
    expect(wrap('abcdefghijklm', 104, 20, 5)).toEqual(['abcdefghij', 'klm']);
  });
});
