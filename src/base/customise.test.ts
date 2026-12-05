import { describe, expect, it } from 'vitest';
import { actionFor, clash, fontFaces, FONTS, keyLabel, keyName, motes, movedPage, PAGE_MOTIONS, seasonFor, seasonUntil, sidebarOrder, soundClip, SOUND_PACKS, type UiSound } from './customise';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

describe('typefaces', () => {
  it('serves every built-in one from the player itself, with files that are there', () => {
    for (const font of FONTS.filter((f) => f.file)) {
      const rules = fontFaces(font);
      expect(rules).not.toMatch(/https?:/);
      for (const [, file] of rules.matchAll(/url\("\/fonts\/([^"]+)"\)/g)) expect(existsSync(resolve(__dirname, '../../public/fonts', file)), file).toBe(true);
    }
    expect(FONTS.filter((f) => f.file)).toHaveLength(15);
  });
});

describe('seasons', () => {
  it('starts and ends on their days, over the turn of the year too', () => {
    expect(seasonFor(new Date(2026, 11, 1))?.name).toBe('WINTER');
    expect(seasonFor(new Date(2027, 0, 6))?.name).toBe('WINTER');
    expect(seasonFor(new Date(2027, 0, 7))).toBeUndefined();
    expect(seasonFor(new Date(2026, 9, 20))?.name).toBe('HALLOWEEN');
    expect(seasonFor(new Date(2026, 9, 19))).toBeUndefined();
    expect(seasonFor(new Date(2026, 3, 30))?.name).toBe('SPRING');
    expect(seasonUntil(seasonFor(new Date(2026, 11, 5))!, new Date(2026, 11, 5))).toBe('6 January');
  });
});

describe('the sidebar', () => {
  const pages = ['home', 'search', 'library', 'queue'] as const;
  it('keeps the listener order, forgets names it does not know, and moves one place at a time', () => {
    expect(sidebarOrder(pages, ['queue', 'gone', 'search'])).toEqual(['queue', 'search', 'home', 'library']);
    expect(movedPage(pages, [], 'library', -1)).toEqual(['home', 'library', 'search', 'queue']);
    expect(movedPage(pages, [], 'home', -1)).toEqual(['home', 'search', 'library', 'queue']);
  });
});

describe('the moving background', () => {
  it('is the same for the same moment, stays on the page, and is nothing when still', () => {
    expect(motes('NONE', 1000)).toEqual([]);
    for (const { name } of PAGE_MOTIONS.filter((m) => m.name !== 'NONE')) {
      const now = motes(name, 123_456, 7, 1);
      expect(now).toEqual(motes(name, 123_456, 7, 1));
      expect(now.length).toBeGreaterThan(0);
      for (const m of now) {
        expect(m.x).toBeGreaterThanOrEqual(0);
        expect(m.x).toBeLessThanOrEqual(1);
        expect(m.y).toBeGreaterThanOrEqual(0);
        expect(m.y).toBeLessThanOrEqual(1);
        expect(m.alpha).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('button sounds', () => {
  it('are short, never clip, are silent for None and heard for the rest', () => {
    const sounds: UiSound[] = ['CLICK', 'TOGGLE', 'LIKE', 'QUEUE', 'ERROR', 'STARTUP'];
    for (const { name } of SOUND_PACKS) for (const sound of sounds) {
      const clip = soundClip(name, sound);
      if (name === 'NONE') { expect(clip.length).toBe(0); continue; }
      expect(clip.length).toBeGreaterThan(0);
      expect(clip.length).toBeLessThan(44100 * 2);
      expect(Math.max(...clip.map(Math.abs))).toBeLessThanOrEqual(1);
      expect(Math.max(...clip.map(Math.abs))).toBeGreaterThan(0.05);
    }
  });
});

describe('the keys', () => {
  it('names a press the same way it is kept, and finds what it does and what it would take from', () => {
    expect(keyName({ key: 'K', shiftKey: true })).toBe('Shift+k');
    expect(keyName({ key: '?', shiftKey: true })).toBe('?');
    expect(keyName({ key: 'ArrowRight', shiftKey: true })).toBe('Shift+ArrowRight');
    expect(keyLabel(' ')).toBe('Space');
    expect(keyLabel('Ctrl+k')).toBe('Ctrl + K');
    expect(actionFor({}, 'n')).toBe('next');
    expect(actionFor({ next: 'j' }, 'n')).toBeUndefined();
    expect(actionFor({ next: 'j' }, 'j')).toBe('next');
    expect(clash({}, 'next', 'p')?.name).toBe('previous');
    expect(clash({}, 'next', 'n')).toBeUndefined();
  });
});
