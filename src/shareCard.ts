/*
 * The share card for a song, drawn on a canvas from Base's layout (base/shareCard.ts) and saved as a PNG: the cover on
 * its own colour, title and artist, the line being sung if it is the song playing, and a QR code to the song.
 */
import QRCode from 'qrcode';
import { baseline, HEIGHT, MARGIN, WIDTH, layout, type Layout, type Words } from './base/shareCard';
import { coverColour } from './hosted/themes';
import { live } from './live';
import type { Track } from './types';
import { pageUrl } from './util';

function picture(url: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = url;
  });
}

/** The line being sung now in the lyrics shown, only from timed lyrics, as Base's lyricAt. */
function lyricNow(track: Track): string | undefined {
  const { playback, lyrics } = live.state;
  if (playback?.track?.key !== track.key || !lyrics) return undefined;
  const shown = lyrics.sources.find((s) => s.provider === lyrics.selected);
  if (!shown?.synced) return undefined;
  return shown.lines.filter((l) => (l.startMs ?? Infinity) <= playback.positionMs).at(-1)?.text || undefined;
}

export async function drawShareCard(card: Layout, cover?: HTMLImageElement): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext('2d')!;
  const gradient = c.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, card.top);
  gradient.addColorStop(1, card.bottom);
  c.fillStyle = gradient;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  const box = card.cover;
  c.save();
  c.beginPath();
  c.roundRect(box.x, box.y, box.width, box.height, 36);
  c.clip();
  if (cover) {
    // A video's picture is wider than a cover: its middle square, rather than squashed.
    const side = Math.min(cover.naturalWidth, cover.naturalHeight);
    c.drawImage(cover, (cover.naturalWidth - side) / 2, (cover.naturalHeight - side) / 2, side, side, box.x, box.y, box.width, box.height);
  }
  else { c.fillStyle = card.quiet; c.globalAlpha = 0.2; c.fillRect(box.x, box.y, box.width, box.height); }
  c.restore();

  const words = (w: Words, colour: string) => {
    c.fillStyle = colour;
    c.font = `${w.italic ? 'italic ' : ''}${w.bold ? 'bold ' : ''}${w.size}px system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
    w.lines.forEach((line, n) => c.fillText(line, MARGIN, baseline(w, n)));
  };
  words(card.title, card.ink);
  words(card.artist, card.quiet);
  words(card.lyric, card.ink);
  words(card.brand, card.ink);
  words(card.qrSays, card.quiet);

  // Dark on a light square, as a phone's camera reads best.
  const qr = card.qr;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.roundRect(qr.x, qr.y, qr.width, qr.height, 18);
  c.fill();
  const code = QRCode.create(card.link, { errorCorrectionLevel: 'M' });
  const size = code.modules.size;
  const cell = qr.width / (size + 4);
  c.fillStyle = '#000000';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (code.modules.get(y, x)) c.fillRect(qr.x + (x + 2) * cell, qr.y + (y + 2) * cell, cell + 0.5, cell + 0.5);
  }
  return canvas;
}

/** Makes [track]'s card and saves it as a PNG. */
export async function saveShareCard(track: Track) {
  const [cover, colour] = track.artworkUrl ? await Promise.all([picture(track.artworkUrl), coverColour(track.artworkUrl)]) : [undefined, undefined];
  const canvas = await drawShareCard(layout(track.title, track.artistLine, lyricNow(track), pageUrl(track), colour), cover);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return live.notice('The card could not be made');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${track.title} - ${track.artistLine} - share card.png`.replace(/[\\/:*?"<>|]/g, '');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  live.notice('Share card saved', 'good');
}
