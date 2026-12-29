import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { nextBox, type Box } from './focus';
import { pressed } from './keys';
import { russian } from './ru';
import { fill, language, setLanguage, startIn } from './words';

const box = (left: number, top: number, width = 100, height = 100): Box => ({ left, top, right: left + width, bottom: top + height });

describe('moving round with a remote', () => {
  // Two rows of three cards, the second scrolled a little to the side.
  const cards = [box(0, 0), box(120, 0), box(240, 0), box(30, 200), box(150, 200), box(270, 200)];

  it('goes to the next card along, and to the one under', () => {
    expect(nextBox(cards[0], cards, 'right')).toBe(1);
    expect(nextBox(cards[1], cards, 'left')).toBe(0);
    expect(nextBox(cards[1], cards, 'down')).toBe(4);
    expect(nextBox(cards[5], cards, 'up')).toBe(2);
  });

  it('stays put at an edge', () => {
    expect(nextBox(cards[0], cards, 'left')).toBe(-1);
    expect(nextBox(cards[2], cards, 'right')).toBe(-1);
    expect(nextBox(cards[4], cards, 'down')).toBe(-1);
  });

  it('finds a neighbour that the larger focused card overlaps', () => {
    expect(nextBox(box(-5, -5, 130, 110), [box(120, 0)], 'right')).toBe(0);
  });
});

describe('the keys of a remote', () => {
  it('knows Samsung and LG numbers as well as names', () => {
    expect(pressed({ key: 'XF86Back', keyCode: 10009 })).toEqual({ act: 'back' });
    expect(pressed({ key: 'Unidentified', keyCode: 10009 })).toEqual({ act: 'back' });
    expect(pressed({ key: 'Unidentified', keyCode: 461 })).toEqual({ act: 'back' });
    expect(pressed({ key: 'Unidentified', keyCode: 10252 })).toEqual({ act: 'toggle' });
    expect(pressed({ key: 'ArrowDown', keyCode: 40 })).toEqual({ move: 'down' });
    expect(pressed({ key: 'a', keyCode: 65 })).toBeUndefined();
  });

  it('deletes a letter with Backspace while typing, and goes back otherwise', () => {
    expect(pressed({ key: 'Backspace', keyCode: 8 }, true)).toBeUndefined();
    expect(pressed({ key: 'Backspace', keyCode: 8 })).toEqual({ act: 'back' });
  });
});

describe('the words', () => {
  it('starts in the language of the system, and keeps the one chosen on the page', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    startIn('ru');
    expect(language()).toBe('ru');
    setLanguage('en');
    startIn('ru');
    expect(language()).toBe('en');
    vi.unstubAllGlobals();
  });

  it('puts the values in', () => expect(fill('Step {0} of {1}', [2, 4])).toBe('Step 2 of 4'));

  it('has every text in Russian, with the same values', () => {
    const source = ['Tv.tsx', 'System.tsx', 'pieces.tsx', 'Menu.tsx', 'Extra.tsx', 'Settings.tsx'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
    const texts = Array.from(source.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g), (m) => m[1]);
    expect(texts.length).toBeGreaterThan(50);
    expect(texts.filter((text) => !(text in russian))).toEqual([]);
    const values = (text: string) => (text.match(/\{\d\}/g) ?? []).sort().join();
    expect(Object.entries(russian).filter(([en, ru]) => values(en) !== values(ru))).toEqual([]);
  });
});
