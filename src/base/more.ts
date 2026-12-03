import type { Choice } from './looks';
import { contrastRatio, mix } from './contrast';

/*
 * What came with 0.50, as Base's VolumeLook.kt, OwnThemes.kt and WholeLook.kt have it: the volume's look, day and night
 * themes, the listener's own themes and their codes, whole looks, the buttons and the lyrics. Noctorium on a computer
 * sends all of it with the settings, under "more"; the hosted player keeps the same in the browser.
 */

export interface VolumeLook {
  shape: string;
  style: string;
  opens: string;
  percentage: boolean;
  mute: boolean;
  boost: boolean;
  speed: boolean;
  quickLevels: boolean;
  scroll: boolean;
  step: number;
}

export interface LyricsLook {
  size: string;
  alignment: string;
  dimOtherLines: boolean;
  font?: string;
  spacing: string;
  glow: boolean;
  highlight: string;
}

/** Two themes and when each is on; times in minutes after midnight. */
export interface DayAndNight { mode: string; day: string; night: string; dayStarts: number; nightStarts: number }

/** One of the listener's own themes: its code, and its colours to show it by. */
export interface SavedTheme { name: string; code: string; background: string; text: string; accent: string }

/** A whole look by name, and for one of the listener's own, the file it is exported as. */
export interface Look { name: string; own: boolean; background?: string; text?: string; accent?: string; file?: string }

export interface More {
  volume: VolumeLook;
  likeIcon: string;
  buttonShape: string;
  buttonOrder: string[];
  lyrics: LyricsLook;
  dayAndNight: DayAndNight;
  savedThemes: SavedTheme[];
  looks: Look[];
  canUndoLook: boolean;
}

export const DEFAULT_VOLUME: VolumeLook = {
  shape: 'CARD', style: 'THEME', opens: 'CLICK', percentage: true, mute: true, boost: true, speed: false, quickLevels: false, scroll: true, step: 5,
};
export const DEFAULT_LYRICS: LyricsLook = { size: 'DEFAULT', alignment: 'AUTO', dimOtherLines: true, spacing: 'DEFAULT', glow: false, highlight: 'COLOUR' };
export const DEFAULT_DAY_AND_NIGHT: DayAndNight = { mode: 'ONE', day: 'NOCTORIUM_DAY', night: 'NOCTORIUM_NIGHT', dayStarts: 420, nightStarts: 1200 };

/** How everything is for a Noctorium from before it. */
export const DEFAULT_MORE: More = {
  volume: DEFAULT_VOLUME, likeIcon: 'HEART', buttonShape: 'ROUND', buttonOrder: [], lyrics: DEFAULT_LYRICS, dayAndNight: DEFAULT_DAY_AND_NIGHT,
  savedThemes: [], looks: [], canUndoLook: false,
};

// ------------------------------------------------------------------ the choices

export const VOLUME_SHAPES: Choice[] = [
  { name: 'CARD', title: 'Card', description: 'A slider lying across a small card, as it has always been.' },
  { name: 'VERTICAL', title: 'Vertical', description: 'A tall slider, up for louder.' },
  { name: 'DIAL', title: 'Dial', description: 'A round dial, turned like a stereo’s.' },
  { name: 'STEPS', title: 'Steps', description: 'Ten bars rising from quiet to loud.' },
  { name: 'PILL', title: 'Pill', description: 'One thick pill that fills as it gets louder.' },
  { name: 'NUMBER', title: 'Big number', description: 'The percentage, large, between a minus and a plus.' },
];

export const VOLUME_STYLES: Choice[] = [
  { name: 'THEME', title: 'Follow the theme', description: 'In the theme’s own colours.' },
  { name: 'GLASS', title: 'Liquid glass', description: 'Clear glass with a bright rim and the page showing through it.' },
  { name: 'NEON', title: 'Neon', description: 'A lit tube on black, glowing in the accent.' },
  { name: 'RETRO', title: 'Retro', description: 'Bevelled grey, like a nineties mixer.' },
  { name: 'STUDIO', title: 'Studio', description: 'A mixing desk’s fader in brushed metal, with green, amber and red.' },
  { name: 'PAPER', title: 'Paper', description: 'Ink on cream paper.' },
  { name: 'COVER', title: 'Cover colours', description: 'In the colour of the cover that is playing.' },
  { name: 'TERMINAL', title: 'Terminal', description: 'Green letters on black.' },
];

export const VOLUME_OPENS: Choice[] = [
  { name: 'CLICK', title: 'On click', description: 'The speaker opens it.' },
  { name: 'HOVER', title: 'On pointing', description: 'It opens while you point at the speaker, and the speaker itself mutes.' },
  { name: 'INLINE', title: 'Always beside the speaker', description: 'No pop-out: a slider in the player, and the speaker mutes.' },
];

export const VOLUME_STEPS = [1, 2, 5, 10];
export const QUICK_LEVELS = [25, 50, 75, 100];

export const LIKE_ICONS: Choice[] = [{ name: 'HEART', title: 'Heart' }, { name: 'STAR', title: 'Star' }, { name: 'THUMB', title: 'Thumb' }];
export const BUTTON_SHAPES: Choice[] = [
  { name: 'ROUND', title: 'Round', description: 'Round buttons, as they have always been.' },
  { name: 'SQUARE', title: 'Square', description: 'Square buttons with softened corners.' },
  { name: 'PLAIN', title: 'Plain', description: 'The icon by itself, with nothing behind it.' },
];
export const LYRICS_FONTS: Choice[] = [{ name: '', title: 'Like the rest' }, { name: 'SERIF', title: 'Serif' }, { name: 'MONO', title: 'Monospace' }];
export const LYRICS_SIZES: Choice[] = [{ name: 'SMALL', title: 'Small' }, { name: 'DEFAULT', title: 'Default' }, { name: 'LARGE', title: 'Large' }, { name: 'HUGE', title: 'Huge' }];
export const LYRICS_SPACINGS: Choice[] = [{ name: 'TIGHT', title: 'Tight' }, { name: 'DEFAULT', title: 'Default' }, { name: 'WIDE', title: 'Wide' }];
export const LYRICS_HIGHLIGHTS: Choice[] = [
  { name: 'COLOUR', title: 'Colour', description: 'The line in bright writing, as it has always been.' },
  { name: 'PILL', title: 'Pill', description: 'The line on a soft pill of the accent.' },
  { name: 'LARGER', title: 'Larger', description: 'The line a size up from the rest.' },
  { name: 'WORDS', title: 'Word by word', description: 'Each word fills with the accent as it is sung, to sing along.' },
];
export const THEME_MODES: Choice[] = [
  { name: 'ONE', title: 'One theme', description: 'The theme you chose, day and night.' },
  { name: 'SYSTEM', title: 'With the system', description: 'Your day theme while the system is light, and your night theme while it is dark.' },
  { name: 'CLOCK', title: 'By the clock', description: 'Your day theme and your night theme, each from the time you say.' },
];

// ------------------------------------------------------------------ the volume

/** Muted, the way back is always there, and boosted, the way to turn it down, whatever was put away. */
export const showsMute = (look: VolumeLook, muted: boolean) => look.mute || muted;
export const showsBoost = (look: VolumeLook, boosted: boolean) => look.boost || boosted;

/** [volume] -- 0 to 1 -- moved by [notches], landing on whole steps rather than drifting between them. */
export function stepped(look: VolumeLook, volume: number, notches: number): number {
  const by = VOLUME_STEPS.includes(look.step) ? look.step : 5;
  return Math.min(100, Math.max(0, Math.round(Math.min(1, Math.max(0, volume)) * 100) + notches * by)) / 100;
}

/** A style's colours: what it lies on, what is written on it, and what is lit. */
export interface VolumeColours { face: string; edge: string; text: string; quiet: string; lit: string; track: string }

interface Page { panel: string; card: string; text: string; subtext: string }

export function volumeColours(style: string, page: Page, accent: string, cover?: string): VolumeColours {
  const c = (face: string, edge: string, text: string, quiet: string, lit: string, track: string): VolumeColours => ({ face, edge, text, quiet, lit, track });
  switch (style) {
    case 'NEON': return readable(c('#050507', accent, '#F6F4FF', '#A9A4B8', accent, '#1C1A24'));
    case 'RETRO': return c('#C0C0C0', '#808080', '#000000', '#3A3A3A', '#000080', '#FFFFFF');
    case 'STUDIO': return c('#2A2D31', '#4A4F55', '#F1F3F5', '#B5BBC2', '#4ADE80', '#15171A');
    case 'PAPER': return c('#F7F3EA', '#D8CFBC', '#2B2620', '#6B6156', '#8A4B2A', '#E3DAC7');
    case 'TERMINAL': return c('#020602', '#1B5E20', '#B9F6CA', '#69C77D', '#00E676', '#0B2A12');
    case 'COVER': return readable(c(page.panel, page.card, page.text, page.subtext, cover ?? accent, page.card));
    default: return c(page.panel, page.card, page.text, page.subtext, accent, page.card);
  }
}

/** A level that cannot be told from what it lies on is no use: it is moved towards the writing until it can. */
function readable(colours: VolumeColours): VolumeColours {
  let lit = colours.lit;
  for (let i = 0; i < 10; i++) {
    if (contrastRatio(lit, colours.face) >= 3) return { ...colours, lit };
    lit = mix(lit, colours.text, 0.15);
  }
  return { ...colours, lit: colours.text };
}

/** A Studio fader's colour at [level], 0 to 1: green, then amber, then red at the top. */
export const studioColour = (level: number) => (level > 0.9 ? '#FF5252' : level > 0.7 ? '#FFC53D' : '#4ADE80');

// ------------------------------------------------------------------ the buttons

/** [group] of a bar's buttons in the listener's [order]; those the order says nothing of stay after the ones it does. */
export function inOrder<T>(group: T[], nameOf: (item: T) => string, order: readonly string[]): T[] {
  if (!order.length) return group;
  const place = (item: T) => {
    const at = order.indexOf(nameOf(item));
    return at < 0 ? order.length + group.indexOf(item) : at;
  };
  return [...group].sort((a, b) => place(a) - place(b));
}

// ------------------------------------------------------------------ day and night

/** Whether it is day at [minute] of the day, for the clock. Two equal times are a day with no night. */
export function isDay(d: DayAndNight, minute: number): boolean {
  if (d.dayStarts === d.nightStarts) return true;
  return d.dayStarts < d.nightStarts ? minute >= d.dayStarts && minute < d.nightStarts : minute >= d.dayStarts || minute < d.nightStarts;
}

/** Whether it is day now, or undefined where that cannot be told. */
export function dayNow(d: DayAndNight, minute: number, systemDark?: boolean): boolean | undefined {
  if (d.mode === 'SYSTEM') return systemDark == null ? undefined : !systemDark;
  return d.mode === 'CLOCK' ? isDay(d, minute) : undefined;
}

/** The theme that is due now, or undefined to leave the one that is on. */
export function dueTheme(d: DayAndNight, minute: number, systemDark?: boolean): string | undefined {
  const day = dayNow(d, minute, systemDark);
  return day == null ? undefined : day ? d.day : d.night;
}

/** These two with [theme] in the place of the one on now, for a theme picked by hand. */
export function pickedTheme(d: DayAndNight, theme: string, minute: number, systemDark?: boolean): DayAndNight {
  const day = dayNow(d, minute, systemDark);
  return day == null ? d : day ? { ...d, day: theme } : { ...d, night: theme };
}

// ------------------------------------------------------------------ own themes

/** Six colours, "#rrggbb", and whether the page is a light one. */
export interface ThemeColours { background: string; panel: string; card: string; text: string; subtext: string; accent: string; light: boolean }

export const THEME_PARTS: [Exclude<keyof ThemeColours, 'light'>, string][] = [
  ['background', 'Page'], ['panel', 'Panels'], ['card', 'Cards'], ['text', 'Writing'], ['subtext', 'Quieter writing'], ['accent', 'Accent'],
];

/** Whether a page in [background] is a light one, seen from the page itself. */
export const isLight = (background: string) => contrastRatio('#000000', background) > contrastRatio('#ffffff', background);

/** [name] as it is kept: one line, no control characters, not too long, and never empty. */
export function cleanName(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().replace(/\s+/g, ' ').slice(0, 24).trim() || 'My theme';
}

/** What is hard to read in these colours, said plainly; empty when nothing is. */
export function hardToRead(c: ThemeColours): string[] {
  const out: string[] = [];
  for (const [where, on] of [['page', c.background], ['panels', c.panel], ['cards', c.card]]) {
    if (contrastRatio(c.text, on) < 4.5) out.push(`The writing is hard to read on the ${where}.`);
  }
  if (contrastRatio(c.subtext, c.background) < 3) out.push('The quieter writing is hard to read on the page.');
  if (contrastRatio(c.accent, c.background) < 2) out.push('The accent can hardly be told from the page.');
  return out;
}

export const CODE_PREFIX = 'NOCT1-';
const COLOUR_BYTES = 1 + 6 * 3;

function fletcher(bytes: ArrayLike<number>): [number, number] {
  let a = 0;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 255;
    b = (b + a) % 255;
  }
  return [a, b];
}

/** A theme as a short line of text to send to somebody: the same code every Noctorium reads and writes. */
export function writeThemeCode(name: string, colours: ThemeColours): string {
  const clean = cleanName(name);
  let text = new TextEncoder().encode(clean);
  if (text.length > 96) text = new TextEncoder().encode(clean.slice(0, 12));
  const body = [colours.light ? 1 : 0];
  for (const [part] of THEME_PARTS) {
    const n = parseInt(colours[part].slice(1), 16);
    body.push((n >> 16) & 255, (n >> 8) & 255, n & 255);
  }
  body.push(...text);
  const all = String.fromCharCode(...body, ...fletcher(body));
  return CODE_PREFIX + btoa(all).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The theme [text] holds, whatever spaces came with it, or undefined when it is not one. */
export function readThemeCode(text: string): { name: string; colours: ThemeColours } | undefined {
  const line = text.replace(/\s/g, '');
  if (!line.startsWith(CODE_PREFIX) || line.length > 200) return undefined;
  const base = line.slice(CODE_PREFIX.length);
  if (!/^[\w-]+$/.test(base)) return undefined;
  let bytes: number[];
  try {
    bytes = [...atob(base.replace(/-/g, '+').replace(/_/g, '/'))].map((c) => c.charCodeAt(0));
  } catch {
    return undefined;
  }
  if (bytes.length < COLOUR_BYTES + 2) return undefined;
  const body = bytes.slice(0, -2);
  const [a, b] = fletcher(body);
  if (a !== bytes[bytes.length - 2] || b !== bytes[bytes.length - 1] || (body[0] & 0xfe) !== 0) return undefined;
  const colour = (i: number) => '#' + body.slice(1 + i * 3, 4 + i * 3).map((v) => v.toString(16).padStart(2, '0')).join('');
  const background = colour(0);
  const name = new TextDecoder().decode(new Uint8Array(body.slice(COLOUR_BYTES)));
  return {
    name: cleanName(name),
    colours: { background, panel: colour(1), card: colour(2), text: colour(3), subtext: colour(4), accent: colour(5), light: isLight(background) },
  };
}
