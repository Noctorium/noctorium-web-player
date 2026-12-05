import type { Choice } from './looks';

/*
 * 0.56's ways to make Noctorium one's own, as Base's MoreCustomisation.kt, Motion.kt and UiSounds.kt have them:
 * typefaces, a moving background, density, seasons, the mini player's skin, the sidebar in one's own order, sounds
 * for the buttons, and the keys. The web player keeps these in the browser, in both of its modes.
 */

// ------------------------------------------------------------------ typefaces

export interface Font extends Choice { family?: string; file?: string; bold?: boolean; scale?: number }

/** Base's FontChoice, with the files the player serves from its own fonts/ folder; nothing comes from anywhere else. */
export const FONTS: Font[] = [
  { name: 'DEFAULT', title: 'Default', description: 'The system’s own typeface.' },
  { name: 'SERIF', title: 'Serif', description: 'A book face, like the notes in a record sleeve.', family: 'Georgia, "Times New Roman", serif' },
  { name: 'MONO', title: 'Monospace', description: 'Every letter the same width, like a terminal.', family: 'ui-monospace, "Cascadia Mono", Consolas, monospace' },
  { name: 'INTER', title: 'Inter', description: 'Clear and plain, made for screens.', file: 'inter' },
  { name: 'MANROPE', title: 'Manrope', description: 'Modern and a little rounded.', file: 'manrope' },
  { name: 'SPACE_GROTESK', title: 'Space Grotesk', description: 'A grotesque with quirks in its letters.', file: 'space_grotesk' },
  { name: 'POPPINS', title: 'Poppins', description: 'Geometric, round and friendly.', file: 'poppins' },
  { name: 'NUNITO', title: 'Nunito', description: 'Soft, with rounded ends.', file: 'nunito' },
  { name: 'LORA', title: 'Lora', description: 'A book serif, warm and easy to read.', file: 'lora' },
  { name: 'PLAYFAIR', title: 'Playfair Display', description: 'A fashion magazine’s high-contrast serif.', file: 'playfair_display' },
  { name: 'DM_SERIF', title: 'DM Serif Display', description: 'A bold display serif, like a poster.', file: 'dm_serif_display', bold: false },
  { name: 'JETBRAINS_MONO', title: 'JetBrains Mono', description: 'A coder’s monospace.', file: 'jetbrains_mono' },
  { name: 'VT323', title: 'VT323', description: 'An old terminal’s glowing letters.', file: 'vt323', bold: false, scale: 1.25 },
  { name: 'PRESS_START', title: 'Press Start 2P', description: 'Pixels, like an arcade machine.', file: 'press_start_2p', bold: false, scale: 0.62 },
  { name: 'ORBITRON', title: 'Orbitron', description: 'Square and space-age.', file: 'orbitron', scale: 0.9 },
  { name: 'ATKINSON', title: 'Atkinson Hyperlegible', description: 'Made to tell every letter apart, for low vision.', file: 'atkinson_hyperlegible' },
  { name: 'COMIC_NEUE', title: 'Comic Neue', description: 'Casual and hand-drawn, but tidy.', file: 'comic_neue' },
  { name: 'CAVEAT', title: 'Caveat', description: 'Handwriting.', file: 'caveat', scale: 1.2 },
];

/** The CSS family a typeface is asked for by: the built-in ones under a name of their own, so no installed copy stands in. */
export const fontFamily = (font: Font) => (font.file ? `"Noctorium ${font.title}"` : font.family);

/** The @font-face rules for a built-in typeface, its files on the player's own origin. */
export function fontFaces(font: Font): string {
  if (!font.file) return '';
  const face = (weight: number, file: string) => `@font-face{font-family:${fontFamily(font)};src:url("/fonts/${file}.ttf") format("truetype");font-weight:${weight};font-display:swap}`;
  return face(400, `${font.file}_regular`) + (font.bold === false ? '' : face(700, `${font.file}_bold`));
}

// ------------------------------------------------------------------ the rest of the choices

export const PAGE_MOTIONS: Choice[] = [
  { name: 'NONE', title: 'Still', description: 'Nothing moves behind the pages.' },
  { name: 'AURORA', title: 'Aurora', description: 'Slow curtains of light in the theme’s colours.' },
  { name: 'DRIFT', title: 'Drift', description: 'Soft colours from the cover, drifting.' },
  { name: 'RAIN', title: 'Rain', description: 'Rain falling past the window.' },
  { name: 'SNOW', title: 'Snow', description: 'Snow falling, slowly.' },
  { name: 'STARS', title: 'Stars', description: 'A sky of stars, twinkling.' },
];

export interface Density extends Choice { row: number; space: number; cover: number }
export const DENSITIES: Density[] = [
  { name: 'COMPACT', title: 'Compact', description: 'More on the screen, closer together.', row: 0.78, space: 0.6, cover: 0.85 },
  { name: 'COMFORTABLE', title: 'Comfortable', description: 'As it has always been.', row: 1, space: 1, cover: 1 },
  { name: 'SPACIOUS', title: 'Spacious', description: 'Room to breathe, and bigger covers.', row: 1.2, space: 1.45, cover: 1.15 },
];

export const MINI_SKINS: Choice[] = [
  { name: 'STANDARD', title: 'Standard', description: 'The cover, the song and the buttons, as it has always been.' },
  { name: 'CASSETTE', title: 'Cassette', description: 'A tape, its reels turning while it plays.' },
  { name: 'TURNTABLE', title: 'Turntable', description: 'The cover as a record, spinning.' },
  { name: 'PILL', title: 'Pill', description: 'One slim line.' },
  { name: 'SQUARE', title: 'Square', description: 'The cover filling a square, with the buttons over it when pointed at.' },
];

export const SOUND_PACKS: Choice[] = [
  { name: 'NONE', title: 'None', description: 'Quiet, as it has always been.' },
  { name: 'SOFT', title: 'Soft', description: 'Gentle taps and chimes.' },
  { name: 'RETRO', title: 'Retro', description: 'Eight-bit blips, like an old console.' },
  { name: 'TYPEWRITER', title: 'Typewriter', description: 'Keys and a bell.' },
];

// ------------------------------------------------------------------ seasons

export interface Season { name: string; title: string; from: [number, number]; to: [number, number]; motion: string; colours: SeasonColours }
export interface SeasonColours { background: string; panel: string; card: string; text: string; subtext: string; accent: string; light: boolean }

/** Base's Season, with its theme's colours. */
export const SEASONS: Season[] = [
  { name: 'WINTER', title: 'Winter', from: [12, 1], to: [1, 6], motion: 'SNOW', colours: { background: '#07101C', panel: '#0B1624', card: '#142236', text: '#F0F6FF', subtext: '#B4C4D8', accent: '#9FD8FF', light: false } },
  { name: 'SPRING', title: 'Spring', from: [4, 1], to: [4, 30], motion: 'DRIFT', colours: { background: '#F4FAF2', panel: '#FFFFFF', card: '#E3F0DF', text: '#1C2A1E', subtext: '#55685A', accent: '#2F7D45', light: true } },
  { name: 'SUMMER', title: 'Summer', from: [7, 1], to: [8, 31], motion: 'DRIFT', colours: { background: '#140C06', panel: '#1C1209', card: '#2A1B0E', text: '#FFF3E2', subtext: '#DCC0A0', accent: '#FFB347', light: false } },
  { name: 'HALLOWEEN', title: 'Halloween', from: [10, 20], to: [10, 31], motion: 'STARS', colours: { background: '#0A0610', panel: '#110A18', card: '#1E1228', text: '#FFF1E6', subtext: '#C9B4C8', accent: '#FF7A1A', light: false } },
];

const dayOf = ([month, day]: [number, number]) => month * 100 + day;

/** The season [date] is in, the ends included, or undefined for the rest of the year. */
export function seasonFor(date: Date): Season | undefined {
  const today = dayOf([date.getMonth() + 1, date.getDate()]);
  return SEASONS.find((s) => {
    const from = dayOf(s.from);
    const to = dayOf(s.to);
    return from <= to ? today >= from && today <= to : today >= from || today <= to;
  });
}

/** "until 6 January", for the season [date] is in. */
export function seasonUntil(season: Season, date: Date): string {
  const year = date.getMonth() + 1 > season.to[0] ? date.getFullYear() + 1 : date.getFullYear();
  return new Date(year, season.to[0] - 1, season.to[1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

// ------------------------------------------------------------------ the sidebar

/** Every page the sidebar can hold, in the [order] given, the ones it does not name after them as they came. */
export function sidebarOrder<T extends string>(pages: readonly T[], order: readonly string[]): T[] {
  const named = order.filter((n): n is T => pages.includes(n as T)).filter((n, i, all) => all.indexOf(n) === i);
  return [...named, ...pages.filter((p) => !named.includes(p))];
}

/** [order] with [page] moved one place up (-1) or down (+1). */
export function movedPage<T extends string>(pages: readonly T[], order: readonly string[], page: T, by: number): T[] {
  const all = sidebarOrder(pages, order);
  const at = all.indexOf(page);
  const to = Math.min(all.length - 1, Math.max(0, at + by));
  if (at < 0 || at === to) return all;
  all.splice(at, 1);
  all.splice(to, 0, page);
  return all;
}

// ------------------------------------------------------------------ the moving background

export type MoteKind = 'GLOW' | 'DOT' | 'STREAK';
export interface Mote { x: number; y: number; radius: number; alpha: number; colour: string; kind: MoteKind; length: number }

/** Five numbers from 0 to 1 for shape [i], the same every time for a seed. */
function rand(seed: number, i: number): number[] {
  let s = (Math.imul(seed + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 0x632be5ab, 0xc2b2ae35)) >>> 0;
  return Array.from({ length: 5 }, () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

const wrap = (v: number) => v - Math.floor(v);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Base's Motion.motes: the shapes of [motion] at [timeMs], the same for the same moment; [beat] 0 to 1 swells them. */
export function motes(motion: string, timeMs: number, seed = 0, beat = 0, accent = '#8B5CF6', base = '#1E1B4B'): Mote[] {
  const t = timeMs / 1000;
  const swell = 1 + clamp(beat) * 0.35;
  const out: Mote[] = [];
  const add = (count: number, make: (r: number[], i: number) => Omit<Mote, 'length'> & { length?: number }) => {
    for (let i = 0; i < count; i++) {
      const m = make(rand(seed, i), i);
      out.push({ length: 0, ...m, alpha: clamp(m.alpha) });
    }
  };
  switch (motion) {
    case 'AURORA': add(5, (r, i) => ({ x: wrap(r[0] + t * 0.012 * (1 + r[1])), y: 0.15 + 0.25 * r[2] + 0.08 * Math.sin(t * 0.2 + r[3] * 2 * Math.PI), radius: (0.35 + 0.25 * r[4]) * swell, alpha: (0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.3 + i))) * Math.min(swell, 1.2), colour: i % 2 === 0 ? accent : base, kind: 'GLOW' })); break;
    case 'DRIFT': add(4, (r, i) => ({ x: 0.5 + 0.4 * Math.sin(t * 0.05 * (1 + r[0]) + r[1] * 2 * Math.PI), y: 0.5 + 0.4 * Math.sin(t * 0.04 * (1 + r[2]) + r[3] * 2 * Math.PI), radius: (0.45 + 0.2 * r[4]) * swell, alpha: 0.22, colour: i % 2 === 0 ? base : accent, kind: 'GLOW' })); break;
    case 'RAIN': add(70, (r) => ({ x: wrap(r[0] - t * 0.02), y: wrap(r[2] + t * (0.55 + 0.45 * r[1])), radius: 0.0015, alpha: (0.18 + 0.2 * r[3]) * Math.min(swell, 1.2), colour: '#B8C7E0', kind: 'STREAK', length: 0.03 + 0.03 * r[4] })); break;
    case 'SNOW': add(80, (r) => ({ x: wrap(r[0] + 0.02 * Math.sin(t * (0.4 + r[1]) + r[3] * 2 * Math.PI)), y: wrap(r[2] + t * (0.025 + 0.035 * r[1])), radius: (0.002 + 0.004 * r[4]) * swell, alpha: 0.45 + 0.4 * r[3], colour: '#FFFFFF', kind: 'DOT' })); break;
    case 'STARS': add(90, (r, i) => ({ x: r[0], y: r[2], radius: (0.001 + 0.003 * r[4]) * swell, alpha: 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + 1.6 * r[1]) + r[3] * 2 * Math.PI)), colour: i % 9 === 0 ? accent : '#FFFFFF', kind: 'DOT' })); break;
  }
  return out;
}

// ------------------------------------------------------------------ the buttons' sounds

export type UiSound = 'CLICK' | 'TOGGLE' | 'LIKE' | 'QUEUE' | 'ERROR' | 'STARTUP';
export const SAMPLE_RATE = 44100;
type Wave = 'SINE' | 'SQUARE' | 'NOISE';
interface Note { hz: number; ms: number; at?: number; level?: number; wave?: Wave; decay?: number }

const N = (hz: number, ms: number, at = 0, level = 0.5, wave: Wave = 'SINE', decay = 8): Note => ({ hz, ms, at, level, wave, decay });

function notes(pack: string, sound: UiSound): Note[] {
  switch (pack) {
    case 'SOFT': return {
      CLICK: [N(1320, 45, 0, 0.3, 'SINE', 6)],
      TOGGLE: [N(880, 60, 0, 0.3), N(1175, 70, 40, 0.25)],
      LIKE: [N(1047, 120, 0, 0.3), N(1319, 160, 70, 0.3), N(1568, 220, 140, 0.25)],
      QUEUE: [N(784, 90, 0, 0.3), N(1047, 120, 60, 0.25)],
      ERROR: [N(392, 140, 0, 0.35), N(330, 180, 110, 0.35)],
      STARTUP: [N(523, 400, 0, 0.25, 'SINE', 4), N(659, 400, 120, 0.25, 'SINE', 4), N(784, 600, 240, 0.25, 'SINE', 4)],
    }[sound];
    case 'RETRO': return {
      CLICK: [N(1760, 30, 0, 0.2, 'SQUARE', 3)],
      TOGGLE: [N(988, 40, 0, 0.2, 'SQUARE', 2), N(1319, 50, 40, 0.2, 'SQUARE', 2)],
      LIKE: [988, 1319, 1760, 2637].map((hz, i) => N(hz, 60, i * 50, 0.18, 'SQUARE', 2)),
      QUEUE: [N(660, 50, 0, 0.2, 'SQUARE', 2), N(990, 70, 50, 0.2, 'SQUARE', 2)],
      ERROR: [N(196, 200, 0, 0.22, 'SQUARE', 2)],
      STARTUP: [523, 659, 784, 1047].map((hz, i) => N(hz, 110, i * 90, 0.18, 'SQUARE', 1.5)),
    }[sound];
    case 'TYPEWRITER': {
      const key = (at = 0) => N(0, 25, at, 0.35, 'NOISE', 10);
      return {
        CLICK: [key(), N(180, 25, 0, 0.3, 'SINE', 10)],
        TOGGLE: [key(), N(0, 30, 60, 0.3, 'NOISE', 10)],
        LIKE: [N(0, 25, 0, 0.3, 'NOISE', 10), N(2093, 500, 40, 0.3, 'SINE', 5)],
        STARTUP: [N(0, 25, 0, 0.3, 'NOISE', 10), N(2093, 500, 40, 0.3, 'SINE', 5)],
        QUEUE: [N(0, 60, 0, 0.3, 'NOISE', 4), N(220, 60, 0, 0.2, 'SINE', 6)],
        ERROR: [key(), key(70), key(140)],
      }[sound];
    }
    default: return [];
  }
}

/** Base's UiSounds.clip: [sound] in [pack] as samples from -1 to 1 at [SAMPLE_RATE]; empty for None. */
export function soundClip(pack: string, sound: UiSound): Float32Array {
  const all = notes(pack, sound);
  if (!all.length) return new Float32Array(0);
  const out = new Float32Array(Math.floor((Math.max(...all.map((n) => (n.at ?? 0) + n.ms)) * SAMPLE_RATE) / 1000));
  let noise = 0x2545f491;
  for (const n of all) {
    const start = Math.floor(((n.at ?? 0) * SAMPLE_RATE) / 1000);
    const count = Math.floor((n.ms * SAMPLE_RATE) / 1000);
    for (let i = 0; i < count && start + i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      const phase = (n.hz * t) % 1;
      let wave: number;
      if (n.wave === 'SQUARE') wave = phase < 0.5 ? 0.6 : -0.6;
      else if (n.wave === 'NOISE') { noise ^= noise << 13; noise ^= noise >>> 17; noise ^= noise << 5; wave = (noise & 0xffff) / 32768 - 1; }
      else wave = Math.sin(2 * Math.PI * phase);
      const envelope = Math.min(1, i / (SAMPLE_RATE * 0.002)) * Math.exp((-(n.decay ?? 8) * t) / (n.ms / 1000));
      out[start + i] += wave * envelope * (n.level ?? 0.5);
    }
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (peak > 0.95) for (let i = 0; i < out.length; i++) out[i] *= 0.95 / peak;
  return out;
}

// ------------------------------------------------------------------ the keys

export interface KeyAction { name: string; title: string; key: string }

/** What a key can do, and the key it has always done it with. */
export const KEY_ACTIONS: KeyAction[] = [
  { name: 'toggle', title: 'Play or pause', key: ' ' },
  { name: 'forward', title: 'Forward 5 seconds', key: 'ArrowRight' },
  { name: 'back', title: 'Back 5 seconds', key: 'ArrowLeft' },
  { name: 'forwardLong', title: 'Forward 30 seconds', key: 'Shift+ArrowRight' },
  { name: 'backLong', title: 'Back 30 seconds', key: 'Shift+ArrowLeft' },
  { name: 'next', title: 'Next song', key: 'n' },
  { name: 'previous', title: 'Previous song', key: 'p' },
  { name: 'shuffle', title: 'Shuffle', key: 's' },
  { name: 'repeat', title: 'Repeat', key: 'r' },
  { name: 'mute', title: 'Mute', key: 'm' },
  { name: 'like', title: 'Like the song', key: 'l' },
  { name: 'search', title: 'Search', key: '/' },
];

/** A key press as the keys are kept: its modifiers then the key, "Ctrl+Shift+k"; one letter in lower case. */
export function keyName(e: { key: string; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean; metaKey?: boolean }): string {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // Shift is part of what a symbol is (? is Shift+/), so it is named only with a key that does not change under it.
  const shift = e.shiftKey && (e.key.length > 1 || /[a-z]/i.test(e.key));
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.metaKey && 'Meta', shift && 'Shift', key === ' ' ? ' ' : key].filter(Boolean).join('+');
}

/** How a key is written for a person: "Space", "Shift + →". */
export function keyLabel(key: string): string {
  if (!key) return 'None';
  const names: Record<string, string> = { ' ': 'Space', ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓' };
  // A key of its own that is "+" would split into nothing; it is the last part, after its modifiers.
  const parts = key.endsWith('++') ? [...key.slice(0, -2).split('+'), '+'] : key === '+' ? ['+'] : key.split('+');
  return parts.map((part) => names[part] ?? (part.length === 1 ? part.toUpperCase() : part)).join(' + ');
}

/** Every action's key: the listener's where they set one ("" for none), the usual one otherwise. */
export function keysInForce(own: Record<string, string>): Record<string, string> {
  return Object.fromEntries(KEY_ACTIONS.map((a) => [a.name, own[a.name] ?? a.key]));
}

/** The action [key] does, if any. */
export function actionFor(own: Record<string, string>, key: string): string | undefined {
  if (!key) return undefined;
  return Object.entries(keysInForce(own)).find(([, k]) => k === key)?.[0];
}

/** Another action that already has [key], which taking it would leave with none. */
export function clash(own: Record<string, string>, action: string, key: string): KeyAction | undefined {
  const other = actionFor(own, key);
  return other && other !== action ? KEY_ACTIONS.find((a) => a.name === other) : undefined;
}
