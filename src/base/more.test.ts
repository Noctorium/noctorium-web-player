import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import {
  DEFAULT_DAY_AND_NIGHT, DEFAULT_VOLUME, VOLUME_STYLES, cleanName, dueTheme, hardToRead, inOrder, pickedTheme, readThemeCode, showsBoost, showsMute,
  stepped, volumeColours, writeThemeCode,
} from './more';
import { themes } from '../hosted/themes';

describe('what came with 0.50', () => {
  it('writes and reads the same theme code as every other Noctorium', () => {
    const colours = { background: '#101010', panel: '#181818', card: '#202020', text: '#eeeeee', subtext: '#aaaaaa', accent: '#00ff88', light: false };
    const code = 'NOCT1-ABAQEBgYGCAgIO7u7qqqqgD_iE1pbmW4pg';
    expect(writeThemeCode('Mine', colours)).toBe(code);
    expect(readThemeCode(` ${code.slice(0, 12)}\n${code.slice(12)} `)).toEqual({ name: 'Mine', colours });
    for (const broken of ['', 'NOCT1-', code.slice(0, -1), code.replace('A', 'B'), code.slice(6), 'NOCT1-' + '%'.repeat(40), 'NOCT1-' + 'A'.repeat(400)]) {
      expect(readThemeCode(broken), broken).toBeUndefined();
    }
    expect(cleanName('  a\u0007\n b  ')).toBe('a b');
    expect(cleanName('\n')).toBe('My theme');
  });

  it('says what cannot be read', () => {
    expect(hardToRead({ background: '#101010', panel: '#181818', card: '#202020', text: '#eeeeee', subtext: '#aaaaaa', accent: '#00ff88', light: false })).toEqual([]);
    expect(hardToRead({ background: '#101010', panel: '#181818', card: '#202020', text: '#222222', subtext: '#202020', accent: '#111111', light: false })).toHaveLength(5);
  });

  it('steps the volume in whole steps, and never hides the way back', () => {
    expect(stepped(DEFAULT_VOLUME, 0.72, 1)).toBe(0.77);
    expect(stepped(DEFAULT_VOLUME, 0.98, 1)).toBe(1);
    expect(stepped({ ...DEFAULT_VOLUME, step: 37 }, 0.5, -1)).toBe(0.45);
    const bare = { ...DEFAULT_VOLUME, mute: false, boost: false };
    expect([showsMute(bare, false), showsMute(bare, true), showsBoost(bare, true)]).toEqual([false, true, true]);
  });

  it("can tell every style's level from what it lies on, in every theme", () => {
    for (const { name } of VOLUME_STYLES.filter((s) => s.name !== 'THEME' && s.name !== 'GLASS')) {
      for (const theme of themes) {
        const c = volumeColours(name, theme, theme.accent, '#101010');
        expect(contrastRatio(c.lit, c.face), `${name} in ${theme.name}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('turns the theme with the clock and the system', () => {
    const clock = { ...DEFAULT_DAY_AND_NIGHT, mode: 'CLOCK' };
    expect([dueTheme(clock, 419), dueTheme(clock, 420), dueTheme(clock, 1200)]).toEqual(['NOCTORIUM_NIGHT', 'NOCTORIUM_DAY', 'NOCTORIUM_NIGHT']);
    expect(dueTheme({ ...clock, dayStarts: 1200, nightStarts: 420 }, 60)).toBe('NOCTORIUM_DAY');
    expect(dueTheme({ ...clock, mode: 'SYSTEM' }, 0, undefined)).toBeUndefined();
    expect(dueTheme({ ...clock, mode: 'SYSTEM' }, 0, true)).toBe('NOCTORIUM_NIGHT');
    expect(pickedTheme(clock, 'NORD', 600).day).toBe('NORD');
    expect(pickedTheme(DEFAULT_DAY_AND_NIGHT, 'NORD', 600)).toEqual(DEFAULT_DAY_AND_NIGHT);
  });

  it('puts the buttons in the order asked for, and the rest after', () => {
    const id = (x: string) => x;
    expect(inOrder(['A', 'B', 'C'], id, [])).toEqual(['A', 'B', 'C']);
    expect(inOrder(['A', 'B', 'C'], id, ['C', 'X'])).toEqual(['C', 'A', 'B']);
  });
});
