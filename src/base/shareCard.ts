/*
 * Base's ShareCard (share/ShareCard.kt), ported: where each thing goes on the 1080 by 1920 share card, so that the
 * card made here is the one every Noctorium makes. Colours are "#rrggbb".
 */
import { contrastRatio, mix } from './contrast';

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MARGIN = 96;
export const COVER = 760;
export const QR = 220;
const NO_COLOUR = '#1a1426';

export interface Box { x: number; y: number; width: number; height: number }

/** Lines of writing, as Base's Words: each line's baseline is top + (n + 1) × lineHeight, less a fifth of the size. */
export interface Words { lines: string[]; size: number; top: number; bold?: boolean; italic?: boolean }
export const lineHeight = (w: Words) => Math.floor((w.size * 6) / 5);
export const bottom = (w: Words) => w.top + w.lines.length * lineHeight(w);
export const baseline = (w: Words, n: number) => w.top + (n + 1) * lineHeight(w) - Math.floor(w.size / 5);

export interface Layout {
  top: string; bottom: string; ink: string; quiet: string;
  cover: Box; title: Words; artist: Words; lyric: Words; qr: Box; link: string; brand: Words; qrSays: Words;
}

export function layout(title: string, artist: string, lyric: string | undefined, link: string, coverColour?: string): Layout {
  const [top, bottomColour] = background(coverColour);
  const width = WIDTH - 2 * MARGIN;
  const cover = { x: (WIDTH - COVER) / 2, y: 250, width: COVER, height: COVER };
  const titleSize = wrap(title, width, 76, Infinity).length <= 2 ? 76 : 60;
  const titleWords: Words = { lines: wrap(title.trim() ? title : 'Untitled', width, titleSize, 3), size: titleSize, top: cover.y + COVER + 70, bold: true };
  const artistWords: Words = { lines: wrap(artist, width, 44, 2), size: 44, top: bottom(titleWords) + 12 };
  const qr = { x: WIDTH - MARGIN - QR, y: HEIGHT - MARGIN - QR, width: QR, height: QR };
  const lyricText = lyric?.trim() ? `“${lyric.trim()}”` : undefined;
  const lyricTop = bottom(artistWords) + 60;
  const lyricRoom = Math.trunc((qr.y - 40 - lyricTop) / Math.floor((46 * 6) / 5));
  const lyricWords: Words = { lines: !lyricText || lyricRoom < 1 ? [] : wrap(lyricText, width, 46, Math.min(4, lyricRoom)), size: 46, top: lyricTop, italic: true };
  return {
    top, bottom: bottomColour, ink: '#ffffff', quiet: mix('#ffffff', top, 0.28),
    cover, title: titleWords, artist: artistWords, lyric: lyricWords, qr, link,
    brand: { lines: ['Noctorium'], size: 52, top: qr.y + QR - Math.floor((52 * 6) / 5) * 2, bold: true },
    qrSays: { lines: ['Scan to listen'], size: 34, top: qr.y + QR - Math.floor((34 * 6) / 5) },
  };
}

/** The cover's colour taken towards black until white writing reads on it, and darker still at the bottom. */
export function background(colour?: string): [string, string] {
  let top = colour ?? NO_COLOUR;
  for (let steps = 0; contrastRatio('#ffffff', top) < 5.5 && steps < 20; steps++) top = mix(top, '#000000', 0.12);
  return [top, mix(top, '#000000', 0.55)];
}

/** [text] in at most [most] lines no wider than [width] at [size], as Base counts it: 0.52 of the size a character. */
export function wrap(text: string, width: number, size: number, most: number): string[] {
  const fits = Math.max(4, Math.trunc(width / (size * 0.52)));
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    let rest = word;
    while (rest.length > fits) {
      if (line) { lines.push(line); line = ''; }
      lines.push(rest.slice(0, fits));
      rest = rest.slice(fits);
    }
    if (!line) line = rest;
    else if (line.length + 1 + rest.length <= fits) line = `${line} ${rest}`;
    else { lines.push(line); line = rest; }
  }
  if (line) lines.push(line);
  if (lines.length <= most) return lines;
  const kept = lines.slice(0, most);
  kept[most - 1] = kept[most - 1].slice(0, fits - 1).trimEnd() + '…';
  return kept;
}
