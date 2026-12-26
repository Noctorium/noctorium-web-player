import { useSyncExternalStore } from 'react';
import { russian } from './ru';

/* The TV page's own words, in English or Russian: t('Text {0}', value). Names of songs and playlists never go through it. */

export type Language = 'en' | 'ru';
const KEPT = 'noctorium.tv.language';

function first(): Language {
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* Asked of the device below. */ }
  if (kept === 'en' || kept === 'ru') return kept;
  return typeof navigator !== 'undefined' && /^ru/i.test(navigator.language || '') ? 'ru' : 'en';
}

let current: Language | undefined;
const listeners = new Set<() => void>();
export const language = (): Language => (current ??= first());

export function setLanguage(to: Language) {
  current = to;
  try { localStorage.setItem(KEPT, to); } catch { /* For this visit. */ }
  listeners.forEach((l) => l());
}

/** The language of the system the page is on, unless one was chosen on the page. */
export function startIn(system: Language) {
  try { if (localStorage.getItem(KEPT)) return; } catch { /* Nothing chosen. */ }
  setLanguage(system);
}

export function useLanguage(): Language {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, language);
}

export function fill(text: string, values: (string | number)[]): string {
  return text.replace(/\{(\d)\}/g, (_, n) => String(values[Number(n)] ?? ''));
}

export function t(text: string, ...values: (string | number)[]): string {
  return fill(language() === 'ru' ? russian[text] ?? text : text, values);
}
