import { useSyncExternalStore } from 'react';

/*
 * The listener's own picture behind the pages, as Base's PageBackdrop: kept in this browser alone and never sent
 * anywhere -- the picture itself in IndexedDB, where there is room for one, and how it is drawn beside it.
 */

export interface PagePicture { url: string; blur: number; dim: number }

export const MOST_BLUR = 40;
export const LEAST_DIM = 40;
export const MOST_DIM = 95;
/** The longest side a picture is kept at: larger is slower to blur and no better to look at. */
const LONGEST = 2560;

let now: PagePicture | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

export function usePagePicture(): PagePicture | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
}

const within = (n: unknown, least: number, most: number, fallback: number) => Math.min(most, Math.max(least, Number.isFinite(n) ? Number(n) : fallback));

function look(): { blur: number; dim: number } {
  try {
    const kept = JSON.parse(localStorage.getItem('noctorium:page-picture') ?? '{}');
    return { blur: within(kept.blur, 0, MOST_BLUR, 12), dim: within(kept.dim, LEAST_DIM, MOST_DIM, 75) };
  } catch {
    return { blur: 12, dim: 75 };
  }
}

/** One step with the one file kept; null where the browser keeps none, as a private window may not. */
function stored<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('noctorium', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('files');
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const request = act(open.result.transaction('files', mode).objectStore('files'));
        request.onsuccess = () => { resolve(request.result); open.result.close(); };
        request.onerror = () => { resolve(null); open.result.close(); };
      };
    } catch {
      resolve(null);
    }
  });
}

function show(file: Blob | null) {
  if (now) URL.revokeObjectURL(now.url);
  now = file ? { url: URL.createObjectURL(file), ...look() } : null;
  changed();
}

/** The picture kept last time, put back. */
export async function restorePagePicture() {
  const file = await stored<unknown>('readonly', (s) => s.get('page-picture'));
  if (file instanceof Blob) show(file);
}

/** Keeps [file] as the picture behind the pages. False, and nothing changed, when it is no picture. */
export async function setPagePicture(file: Blob): Promise<boolean> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
    if (!small) return false;
    await stored('readwrite', (s) => s.put(small, 'page-picture'));
    show(small);
    return true;
  } catch {
    return false;
  }
}

export function forgetPagePicture() {
  void stored('readwrite', (s) => s.delete('page-picture'));
  show(null);
}

export function drawPagePicture(change: Partial<{ blur: number; dim: number }>) {
  if (!now) return;
  now = { ...now, ...change };
  try { localStorage.setItem('noctorium:page-picture', JSON.stringify({ blur: now.blur, dim: now.dim })); } catch { /* it holds until the page is closed */ }
  changed();
}
