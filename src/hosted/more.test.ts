import { describe, expect, it } from 'vitest';
import { changeMore, moreOf, readLookFile, type Wearable } from './more';

const colours = { background: '#101010', panel: '#181818', card: '#202020', text: '#eeeeee', subtext: '#aaaaaa', accent: '#00ff88', light: false };
const start: Wearable = { theme: 'NORD', accent: 'MINT', progressBarStyle: 'BARS', visualiser: 'BARS', iconSet: 'STANDARD', animations: true };
const does = (p: Wearable, c: Record<string, unknown>) => changeMore(p, c, colours)!;

describe("the hosted player's looks", () => {
  it('put a whole look on and take it off again', () => {
    const worn = does(start, { type: 'lookUse', name: 'Neon' });
    expect(worn).toMatchObject({ theme: 'SYNTHWAVE', progressBarStyle: 'NEON', visualiser: 'MIRROR', more: { volume: { shape: 'DIAL', style: 'NEON' } } });
    expect(moreOf(worn.more).canUndoLook).toBe(true);
    const back = does(worn, { type: 'lookUndo' });
    expect(back).toMatchObject({ theme: 'NORD', accent: 'MINT', progressBarStyle: 'BARS', visualiser: 'BARS' });
    expect(moreOf(back.more)).toMatchObject({ canUndoLook: false, volume: { shape: 'CARD', style: 'THEME' } });
  });

  it('keep, export and import one of the listener’s own, custom colours and all', () => {
    const custom = does(start, { type: 'customTheme', ...colours });
    expect(custom).toMatchObject({ theme: 'CUSTOM', accent: 'THEME' });
    const own = does(custom, { type: 'lookKeep', name: ' Mine ' });
    const file = moreOf(own.more).looks.find((l) => l.own)!.file!;
    // Noctorium's own reader takes the colours as solid numbers.
    expect(JSON.parse(file).look.customTheme.background).toBe(0xff101010);
    expect(readLookFile(file)).toMatchObject({ name: 'Mine', theme: 'CUSTOM', customTheme: colours, seekBar: 'BARS' });
    expect(does(start, { type: 'lookFile', text: file }).more!.savedLooks).toHaveLength(1);
    for (const broken of ['', '{}', '[]', 'null', '{"noctoriumLook":2,"look":{"name":"x"}}', '{"noctoriumLook":1,"look":7}']) expect(readLookFile(broken), broken).toBeUndefined();
    expect(readLookFile('{"noctoriumLook":1,"look":{"name":"x","theme":"CUSTOM","seekBar":"NOPE","volume":{"shape":9}}}'))
      .toMatchObject({ theme: undefined, seekBar: undefined, volume: { shape: 'CARD' } });
  });

  it('take a theme by its code, and refuse what is not one', () => {
    const taken = does(start, { type: 'themeCode', code: 'NOCT1-ABAQEBgYGCAgIO7u7qqqqgD_iE1pbmW4pg' });
    expect(taken).toMatchObject({ theme: 'CUSTOM', more: { customTheme: colours, savedThemes: [{ name: 'Mine', colours }] } });
    expect(() => does(start, { type: 'themeCode', code: 'NOCT1-AAAA' })).toThrow('whole theme code');
    expect(() => does(start, { type: 'customTheme', ...colours, text: 'red' })).toThrow('colour');
  });

  it('moves a button from the order it is shown in', () => {
    const moved = does(start, { type: 'buttonMove', name: 'QUEUE', by: -1, shown: 'SLEEP_TIMER,LYRICS,QUEUE' });
    expect(moved.more!.buttonOrder).toEqual(['SLEEP_TIMER', 'QUEUE', 'LYRICS']);
    expect(does(moved, { type: 'buttonsReset' }).more!.buttonOrder).toEqual([]);
    expect(() => does(start, { type: 'buttonMove', name: 'NOPE', by: 1, shown: 'QUEUE' })).toThrow();
  });

  it('keeps only what it knows of a changed part', () => {
    const changed = does(start, { type: 'volumeLook', look: { shape: 'DIAL', style: 'CHEESE', step: 3, mute: 'no' } });
    expect(changed.more!.volume).toMatchObject({ shape: 'DIAL', style: 'THEME', step: 5, mute: true });
    expect(does(start, { type: 'dayAndNight', look: { mode: 'CLOCK', dayStarts: 99999, day: 'NOPE' } }).more!.dayAndNight)
      .toEqual({ mode: 'CLOCK', day: 'NOCTORIUM_DAY', night: 'NOCTORIUM_NIGHT', dayStarts: 420, nightStarts: 1200 });
    expect(changeMore(start, { type: 'toggle' }, colours)).toBeUndefined();
  });
});
