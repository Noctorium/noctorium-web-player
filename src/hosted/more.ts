import {
  DEFAULT_DAY_AND_NIGHT, DEFAULT_LYRICS, DEFAULT_VOLUME, VOLUME_OPENS, VOLUME_SHAPES, VOLUME_STEPS, VOLUME_STYLES, BUTTON_SHAPES, LIKE_ICONS,
  LYRICS_HIGHLIGHTS, LYRICS_SIZES, LYRICS_SPACINGS, THEME_MODES, cleanName, isLight, readThemeCode, writeThemeCode,
  type DayAndNight, type LyricsLook, type More, type ThemeColours, type VolumeLook,
} from '../base/more';
import { HOME_LAYOUTS, ICON_SETS, VISUALISER_STYLES } from '../base/looks';
import { seekBarStyles } from '../seekbar';
import { accents, themes } from './themes';

/*
 * The hosted player's own copy of what Noctorium keeps for 0.50: in this browser, with the rest of its settings. What
 * is read back -- from the browser, a theme's code, a look's file -- is checked, and a part that is not known is left
 * as it was.
 */

/** A whole look, by the names Noctorium's own look files use, so a file goes from one to the other. */
interface WholeLook {
  name: string;
  theme?: string;
  customTheme?: ThemeColours;
  accent?: string;
  seekBar?: string;
  volume?: VolumeLook;
  lyrics?: LyricsLook;
  visualiser?: string;
  icons?: string;
  likeIcon?: string;
  buttons?: string;
  home?: string;
  animations?: boolean;
}

/** What the hosted player keeps of it. */
export interface KeptMore {
  volume?: VolumeLook;
  likeIcon?: string;
  buttonShape?: string;
  buttonOrder?: string[];
  lyrics?: LyricsLook;
  dayAndNight?: DayAndNight;
  customTheme?: ThemeColours;
  savedThemes?: { name: string; colours: ThemeColours }[];
  savedLooks?: WholeLook[];
  lookBefore?: WholeLook & { mode: string };
}

/** The settings a look changes, as the engine keeps them. */
export interface Wearable {
  theme: string; accent: string; progressBarStyle: string; visualiser: string; iconSet: string; homeLayout?: string; animations: boolean; more?: KeptMore;
}

const V = (shape: string, style = 'THEME', rest: Partial<VolumeLook> = {}): VolumeLook => ({ ...DEFAULT_VOLUME, shape, style, ...rest });
const L = (rest: Partial<LyricsLook> = {}): LyricsLook => ({ ...DEFAULT_LYRICS, ...rest });

/** Base's WholeLook.BUILT_IN, with the parts this page has. */
const BUILT_IN: WholeLook[] = [
  { name: 'Minimal', theme: 'NOCTORIUM_NIGHT', accent: 'THEME', seekBar: 'MINIMAL', volume: V('PILL', 'THEME', { percentage: false }), lyrics: L(), visualiser: 'OFF', icons: 'LINE', likeIcon: 'HEART', buttons: 'PLAIN', home: 'COMPACT' },
  { name: 'Retro', theme: 'WINDOWS_98_NOCTORIUM', accent: 'THEME', seekBar: 'CLASSIC', volume: V('VERTICAL', 'RETRO'), lyrics: L(), visualiser: 'BARS', icons: 'SHARP', likeIcon: 'STAR', buttons: 'SQUARE', home: 'CLASSIC' },
  { name: 'Studio', theme: 'SMOKE', accent: 'MINT', seekBar: 'RULER', volume: V('VERTICAL', 'STUDIO'), lyrics: L(), visualiser: 'LEVEL_METER', icons: 'OUTLINED', likeIcon: 'STAR', buttons: 'SQUARE', home: 'COMPACT' },
  { name: 'Neon', theme: 'SYNTHWAVE', accent: 'THEME', seekBar: 'NEON', volume: V('DIAL', 'NEON'), lyrics: L({ glow: true }), visualiser: 'MIRROR', icons: 'OUTLINED', likeIcon: 'HEART', buttons: 'ROUND', home: 'CLASSIC' },
  { name: 'Cosy', theme: 'NOCTORIUM_PAPER', accent: 'THEME', seekBar: 'THICK', volume: V('PILL', 'PAPER'), lyrics: L({ spacing: 'WIDE' }), visualiser: 'WAVE', icons: 'ROUNDED', likeIcon: 'HEART', buttons: 'ROUND', home: 'TILES' },
  { name: 'Cinema', theme: 'AFTERGLOW', accent: 'ARTWORK', seekBar: 'GRADIENT', volume: V('VERTICAL', 'GLASS'), lyrics: L({ size: 'LARGE', highlight: 'LARGER' }), visualiser: 'RING', icons: 'ROUNDED', likeIcon: 'HEART', buttons: 'PLAIN', home: 'TILES' },
];

// ------------------------------------------------------------------ reading what may be anything

const oneOf = (value: unknown, choices: { name: string }[]) => (choices.some((c) => c.name === value) ? String(value) : undefined);
const record = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined);
const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

export function readVolume(value: unknown, now: VolumeLook = DEFAULT_VOLUME): VolumeLook {
  const v = record(value) ?? {};
  return {
    shape: oneOf(v.shape, VOLUME_SHAPES) ?? now.shape, style: oneOf(v.style, VOLUME_STYLES) ?? now.style, opens: oneOf(v.opens, VOLUME_OPENS) ?? now.opens,
    percentage: flag(v.percentage, now.percentage), mute: flag(v.mute, now.mute), boost: flag(v.boost, now.boost), speed: flag(v.speed, now.speed),
    quickLevels: flag(v.quickLevels, now.quickLevels), scroll: flag(v.scroll, now.scroll), step: VOLUME_STEPS.includes(v.step as number) ? (v.step as number) : now.step,
  };
}

export function readLyrics(value: unknown, now: LyricsLook = DEFAULT_LYRICS): LyricsLook {
  const v = record(value) ?? {};
  return {
    size: oneOf(v.size, LYRICS_SIZES) ?? now.size, alignment: ['AUTO', 'START', 'CENTRE'].includes(String(v.alignment)) ? String(v.alignment) : now.alignment,
    dimOtherLines: flag(v.dimOtherLines, now.dimOtherLines), font: ['DEFAULT', 'SERIF', 'MONO'].includes(String(v.font)) ? String(v.font) : undefined,
    spacing: oneOf(v.spacing, LYRICS_SPACINGS) ?? now.spacing, glow: flag(v.glow, now.glow), highlight: oneOf(v.highlight, LYRICS_HIGHLIGHTS) ?? now.highlight,
  };
}

export function readDayAndNight(value: unknown, now: DayAndNight = DEFAULT_DAY_AND_NIGHT): DayAndNight {
  const v = record(value) ?? {};
  const minute = (x: unknown, fallback: number) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1440 ? (x as number) : fallback);
  return {
    mode: oneOf(v.mode, THEME_MODES) ?? now.mode, day: oneOf(v.day, themes) ?? now.day, night: oneOf(v.night, themes) ?? now.night,
    dayStarts: minute(v.dayStarts, now.dayStarts), nightStarts: minute(v.nightStarts, now.nightStarts),
  };
}

const PARTS = ['background', 'panel', 'card', 'text', 'subtext', 'accent'] as const;

/** Six colours, as "#rrggbb" or as the numbers a look's file has them in; undefined unless every one of them is there. */
export function readColours(value: unknown): ThemeColours | undefined {
  const v = record(value);
  if (!v) return undefined;
  const out = {} as ThemeColours;
  for (const part of PARTS) {
    const given = v[part];
    const text = typeof given === 'number' && Number.isFinite(given) ? `#${(given % 0x1000000).toString(16).padStart(6, '0')}` : String(given ?? '');
    if (!/^#[0-9a-f]{6}$/i.test(text)) return undefined;
    out[part] = text.toLowerCase();
  }
  out.light = isLight(out.background);
  return out;
}

function writeLook(look: WholeLook): string {
  const c = look.customTheme;
  // Noctorium keeps a colour as a number, with the solid alpha in front.
  const numbers = c && { ...Object.fromEntries(PARTS.map((p) => [p, 0xff000000 + parseInt(c[p].slice(1), 16)])), light: c.light };
  return JSON.stringify({ noctoriumLook: 1, look: { ...look, customTheme: numbers } }, null, 2);
}

export function readLookFile(text: string): WholeLook | undefined {
  if (text.length > 64 * 1024) return undefined;
  let file: Record<string, unknown> | undefined;
  try { file = record(JSON.parse(text)); } catch { return undefined; }
  const v = record(file?.look);
  if (file?.noctoriumLook !== 1 || !v || typeof v.name !== 'string') return undefined;
  const customTheme = readColours(v.customTheme);
  return {
    name: cleanName(v.name),
    theme: v.theme === 'CUSTOM' ? (customTheme ? 'CUSTOM' : undefined) : oneOf(v.theme, themes),
    customTheme,
    accent: String(v.accent) in accents ? String(v.accent) : undefined,
    seekBar: seekBarStyles.some(([name]) => name === v.seekBar) ? String(v.seekBar) : undefined,
    volume: v.volume === undefined ? undefined : readVolume(v.volume),
    lyrics: v.lyrics === undefined ? undefined : readLyrics(v.lyrics),
    visualiser: oneOf(v.visualiser, VISUALISER_STYLES),
    icons: oneOf(v.icons, ICON_SETS),
    likeIcon: oneOf(v.likeIcon, LIKE_ICONS),
    buttons: oneOf(v.buttons, BUTTON_SHAPES),
    home: oneOf(v.home, HOME_LAYOUTS),
    animations: typeof v.animations === 'boolean' ? v.animations : undefined,
  };
}

// ------------------------------------------------------------------ what the page is sent, and what it asks for

const list = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);

export function moreOf(kept: KeptMore = {}): More {
  const look = (l: WholeLook, own: boolean) => {
    const c = l.theme === 'CUSTOM' ? l.customTheme : themes.find((t) => t.name === l.theme);
    return { name: l.name, own, background: c?.background, text: c?.text, accent: c?.accent, file: own ? writeLook(l) : undefined };
  };
  return {
    volume: readVolume(kept.volume), likeIcon: kept.likeIcon ?? 'HEART', buttonShape: kept.buttonShape ?? 'ROUND', buttonOrder: list(kept.buttonOrder),
    lyrics: readLyrics(kept.lyrics), dayAndNight: readDayAndNight(kept.dayAndNight),
    // A saved library's file may hold anything: what is not a theme, or a look, is left out.
    savedThemes: list(kept.savedThemes).flatMap((t) => { const colours = readColours(t?.colours); return colours && typeof t.name === 'string' ? [{ name: t.name, colours }] : []; }).map((t) => ({ name: t.name, code: writeThemeCode(t.name, t.colours), background: t.colours.background, text: t.colours.text, accent: t.colours.accent })),
    looks: [...BUILT_IN.map((l) => look(l, false)), ...list(kept.savedLooks).filter((l) => typeof l?.name === 'string').map((l) => look(l, true))],
    canUndoLook: !!kept.lookBefore,
  };
}

const asLook = (p: Wearable, name: string): WholeLook => {
  const m = p.more ?? {};
  return {
    name: cleanName(name), theme: p.theme, customTheme: p.theme === 'CUSTOM' ? m.customTheme : undefined, accent: p.accent, seekBar: p.progressBarStyle,
    volume: readVolume(m.volume), lyrics: readLyrics(m.lyrics), visualiser: p.visualiser, icons: p.iconSet, likeIcon: m.likeIcon ?? 'HEART',
    buttons: m.buttonShape ?? 'ROUND', home: p.homeLayout ?? 'CLASSIC', animations: p.animations,
  };
};

/** [p] wearing [look], with how it was kept for Undo, and one theme from then on. */
function wear<T extends Wearable>(p: T, look: WholeLook): T {
  const m = p.more ?? {};
  const day = readDayAndNight(m.dayAndNight);
  return {
    ...p,
    theme: look.theme ?? p.theme, accent: look.accent ?? p.accent, progressBarStyle: look.seekBar ?? p.progressBarStyle, visualiser: look.visualiser ?? p.visualiser,
    iconSet: look.icons ?? p.iconSet, homeLayout: look.home ?? p.homeLayout, animations: look.animations ?? p.animations,
    more: {
      ...m, customTheme: look.customTheme ?? m.customTheme, volume: look.volume ?? m.volume, lyrics: look.lyrics ?? m.lyrics, likeIcon: look.likeIcon ?? m.likeIcon,
      buttonShape: look.buttons ?? m.buttonShape, dayAndNight: { ...day, mode: 'ONE' }, lookBefore: { ...asLook(p, 'Before'), mode: day.mode },
    },
  };
}

const kept = <T extends { name: string }>(list: T[] | undefined, one: T, most: number) =>
  [...(list ?? []).filter((x) => x.name.toLowerCase() !== one.name.toLowerCase()), one].slice(-most);

/** [c], one of 0.50's commands, done to [p]: the settings after it, or undefined for a command that is not one. Throws what to say. */
export function changeMore<T extends Wearable>(p: T, c: Record<string, unknown>, colours: ThemeColours): T | undefined {
  const m = p.more ?? {};
  const set = (change: KeptMore): T => ({ ...p, more: { ...m, ...change } });
  const custom = (theme: ThemeColours, change: KeptMore = {}): T =>
    ({ ...p, theme: 'CUSTOM', accent: p.accent === 'ARTWORK' ? p.accent : 'THEME', more: { ...m, ...change, customTheme: theme } });
  const name = String(c.name ?? '');
  const need = <X>(value: X | undefined, says: string): X => { if (value === undefined) throw new Error(says); return value; };
  switch (c.type) {
    case 'volumeLook': return set({ volume: readVolume(c.look, readVolume(m.volume)) });
    case 'lyricsLook': return set({ lyrics: readLyrics(c.look, readLyrics(m.lyrics)) });
    case 'dayAndNight': return set({ dayAndNight: readDayAndNight(c.look, readDayAndNight(m.dayAndNight)) });
    case 'likeIcon': return set({ likeIcon: need(oneOf(c.name, LIKE_ICONS), 'No such icon') });
    case 'buttonShape': return set({ buttonShape: need(oneOf(c.name, BUTTON_SHAPES), 'No such shape') });
    case 'buttonMove': {
      const order = [...new Set([...(m.buttonOrder?.length ? m.buttonOrder : []), ...String(c.shown ?? '').split(',').filter((x) => /^[A-Z_]{1,20}$/.test(x))])];
      const from = need(order.includes(name) ? order.indexOf(name) : undefined, 'No such button');
      order.splice(from, 1);
      order.splice(Math.min(order.length, Math.max(0, from + Number(c.by ?? 0))), 0, name);
      return set({ buttonOrder: order });
    }
    case 'buttonsReset': return set({ buttonOrder: [] });
    case 'customTheme': return custom(need(readColours(c), 'Not a colour'));
    case 'themeKeep': return set({ savedThemes: kept(m.savedThemes, { name: cleanName(name), colours }, 40) });
    case 'themeForget': return set({ savedThemes: (m.savedThemes ?? []).filter((t) => t.name !== name) });
    case 'themeUse': return custom(need(m.savedThemes?.find((t) => t.name === name), 'No such theme').colours);
    case 'themeCode': {
      const read = need(readThemeCode(String(c.code ?? '')), 'That is not a whole theme code');
      return custom(read.colours, { savedThemes: kept(m.savedThemes, read, 40) });
    }
    case 'lookUse': return wear(p, need((c.own ? m.savedLooks ?? [] : BUILT_IN).find((l) => l.name === name), 'No such look'));
    case 'lookKeep': return set({ savedLooks: kept(m.savedLooks, asLook(p, name), 30) });
    case 'lookForget': return set({ savedLooks: (m.savedLooks ?? []).filter((l) => l.name !== name) });
    case 'lookUndo': {
      if (!m.lookBefore) return p;
      const { mode, ...before } = m.lookBefore;
      const back = wear(p, before);
      return { ...back, more: { ...back.more, lookBefore: undefined, dayAndNight: { ...readDayAndNight(m.dayAndNight), mode } } };
    }
    case 'lookFile': return set({ savedLooks: kept(m.savedLooks, need(readLookFile(String(c.text ?? '')), 'That file is not a Noctorium look'), 30) });
    default: return undefined;
  }
}
