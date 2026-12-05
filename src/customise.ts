import { useSyncExternalStore } from 'react';
import { DENSITIES, FONTS, KEY_ACTIONS, SAMPLE_RATE, fontFaces, fontFamily, seasonFor, soundClip, type SeasonColours, type UiSound } from './base/customise';

/*
 * 0.56's choices as this browser keeps them: in localStorage, in both the hosted player and the one Noctorium on a
 * computer serves, since they are about this screen. See base/customise.ts for what each means.
 */

export interface Customise {
  font: string;
  pageMotion: string;
  motionWithBeat: boolean;
  density: string;
  queueCovers: boolean;
  seasons: boolean;
  backdrop: string;
  miniSkin: string;
  sidebarOrder: string[];
  iconsOnly: boolean;
  onRight: boolean;
  sounds: { pack: string; volume: number; startup: boolean };
  /** The listener's own keys, by action; "" for an action with none. Those not here keep their usual key. */
  keys: Record<string, string>;
}

export const DEFAULT_CUSTOMISE: Customise = {
  font: 'DEFAULT', pageMotion: 'NONE', motionWithBeat: false, density: 'COMFORTABLE', queueCovers: true, seasons: false, backdrop: 'COVER',
  miniSkin: 'STANDARD', sidebarOrder: [], iconsOnly: false, onRight: false, sounds: { pack: 'NONE', volume: 50, startup: false }, keys: {},
};

/** The backdrops behind now playing: the blurred cover it has always had, and the four that move. */
export const BACKDROPS = [
  { name: 'COVER', title: 'Blurred cover', description: 'The cover, large and out of focus, as it has always been.' },
  { name: 'VISUALISER', title: 'Visualiser', description: 'The visualiser, large and faint, behind everything.' },
  { name: 'PARTICLES', title: 'Particles', description: 'Specks of light in the cover’s colours.' },
  { name: 'DRIFT', title: 'Slow zoom', description: 'The cover, slowly zooming and drifting.' },
  { name: 'AURA', title: 'Aura', description: 'A glow of the cover’s colour that breathes with the music.' },
];

const KEY = 'noctorium:customise';

/** What was kept, each part checked: a part that is not known is the usual one. */
function read(): Customise {
  let kept: Record<string, unknown> = {};
  try { kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* the usual, then */ }
  const d = DEFAULT_CUSTOMISE;
  const str = (v: unknown, ok: (s: string) => boolean, fallback: string) => (typeof v === 'string' && ok(v) ? v : fallback);
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const sounds = (kept.sounds ?? {}) as Record<string, unknown>;
  const keys = kept.keys && typeof kept.keys === 'object' ? (kept.keys as Record<string, unknown>) : {};
  return {
    font: str(kept.font, (s) => FONTS.some((f) => f.name === s), d.font),
    pageMotion: str(kept.pageMotion, (s) => ['NONE', 'AURORA', 'DRIFT', 'RAIN', 'SNOW', 'STARS'].includes(s), d.pageMotion),
    motionWithBeat: bool(kept.motionWithBeat, d.motionWithBeat),
    density: str(kept.density, (s) => DENSITIES.some((x) => x.name === s), d.density),
    queueCovers: bool(kept.queueCovers, d.queueCovers),
    seasons: bool(kept.seasons, d.seasons),
    backdrop: str(kept.backdrop, (s) => BACKDROPS.some((b) => b.name === s), d.backdrop),
    miniSkin: str(kept.miniSkin, (s) => ['STANDARD', 'CASSETTE', 'TURNTABLE', 'PILL', 'SQUARE'].includes(s), d.miniSkin),
    sidebarOrder: Array.isArray(kept.sidebarOrder) ? kept.sidebarOrder.filter((s): s is string => typeof s === 'string').slice(0, 20) : d.sidebarOrder,
    iconsOnly: bool(kept.iconsOnly, d.iconsOnly),
    onRight: bool(kept.onRight, d.onRight),
    sounds: {
      pack: str(sounds.pack, (s) => ['NONE', 'SOFT', 'RETRO', 'TYPEWRITER'].includes(s), d.sounds.pack),
      volume: Number.isFinite(sounds.volume) ? Math.min(100, Math.max(0, Math.round(Number(sounds.volume)))) : d.sounds.volume,
      startup: bool(sounds.startup, d.sounds.startup),
    },
    keys: Object.fromEntries(KEY_ACTIONS.filter((a) => typeof keys[a.name] === 'string').map((a) => [a.name, String(keys[a.name]).slice(0, 40)])),
  };
}

let now = read();
const listeners = new Set<() => void>();

export function useCustomise(): Customise {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
}

export const customise = () => now;

export function setCustomise(change: Partial<Customise>) {
  now = { ...now, ...change };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* it holds until the page is closed */ }
  listeners.forEach((l) => l());
}

// ------------------------------------------------------------------ what each changes on the page

/** The season's colours while seasons are on and one is current: the page's theme for as long as it lasts. */
export function seasonColours(c: Customise, date = new Date()): SeasonColours | undefined {
  return c.seasons ? seasonFor(date)?.colours : undefined;
}

/** The moving background drawn now: the listener's own, or the season's while seasons are on. */
export function motionNow(c: Customise, date = new Date()): string {
  if (c.pageMotion !== 'NONE') return c.pageMotion;
  return (c.seasons && seasonFor(date)?.motion) || 'NONE';
}

/** The typeface and density on the root of the page, as CSS variables and a data attribute styles.css reads. */
export function applyLook(c: Customise) {
  const root = document.documentElement;
  const font = FONTS.find((f) => f.name === c.font) ?? FONTS[0];
  let faces = document.getElementById('noctorium-fonts');
  if (!faces) {
    faces = document.createElement('style');
    faces.id = 'noctorium-fonts';
    document.head.append(faces);
  }
  faces.textContent = fontFaces(font);
  const family = fontFamily(font);
  if (family) root.style.setProperty('--app-font', `${family}, system-ui, sans-serif`);
  else root.style.removeProperty('--app-font');
  root.classList.toggle('font-adjusted', (font.scale ?? 1) !== 1);
  const density = DENSITIES.find((d) => d.name === c.density) ?? DENSITIES[1];
  root.dataset.density = density.name.toLowerCase();
  root.style.setProperty('--density-row', String(density.row));
  root.style.setProperty('--density-space', String(density.space));
  root.style.setProperty('--density-cover', String(density.cover));
  root.classList.toggle('no-queue-covers', !c.queueCovers);
  root.classList.toggle('sidebar-icons', c.iconsOnly);
  root.classList.toggle('sidebar-right', c.onRight);
}

// ------------------------------------------------------------------ the buttons' sounds

let context: AudioContext | undefined;
const buffers = new Map<string, AudioBuffer>();

/** Plays [sound] in the pack chosen, at its volume; nothing while the pack is None or the browser will not. */
export function playSound(sound: UiSound, look = now.sounds) {
  if (look.pack === 'NONE' || look.volume === 0) return;
  try {
    context ??= new AudioContext();
    const key = `${look.pack}:${sound}`;
    let buffer = buffers.get(key);
    if (!buffer) {
      const clip = soundClip(look.pack, sound);
      buffer = context.createBuffer(1, Math.max(1, clip.length), SAMPLE_RATE);
      buffer.getChannelData(0).set(clip);
      buffers.set(key, buffer);
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = look.volume / 100;
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    source.start();
  } catch { /* no sound to be had */ }
}

/** The sound a command makes, if any: a like, a song queued. */
export function soundForCommand(type: string, fields: Record<string, unknown>) {
  if (type === 'like' && !(fields.track as { liked?: boolean } | undefined)?.liked) playSound('LIKE');
  else if (type === 'addToQueue' || type === 'playNext') playSound('QUEUE');
}
