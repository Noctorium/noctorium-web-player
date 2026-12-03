import type { LyricLine } from './types';

/*
 * Lyrics you can sing: how much of the line being sung has been sung. A port of Base's lyrics/Karaoke.kt, so the
 * words fill as they do in every Noctorium.
 */

const WORD = /\S+/g;

/** How many of [line]'s characters are sung at [position], the next line starting at [nextStart]. */
export function sung(line: LyricLine, nextStart: number | undefined, position: number): number {
  const start = line.startMs;
  if (start == null || position < start) return 0;
  const words = [...line.text.matchAll(WORD)].map((m) => [m.index!, m.index! + m[0].length] as const);
  if (!words.length) return 0;
  const next = nextStart ?? Infinity;
  const timed = line.words?.length === words.length ? line.words : undefined;
  const last = words[words.length - 1];
  // A long pause before the next line is not sung slowly: a line takes at most a fair singing time.
  const end = timed ? Math.min(next, timed[timed.length - 1] + Math.max(800, (last[1] - last[0]) * 180))
    : Math.min(next, start + Math.max(1500, line.text.length * 180));
  const starts = timed ?? spread(words, start, end);
  let at = 0;
  starts.forEach((s, i) => { if (s <= position) at = i; });
  const wordEnd = starts[at + 1] ?? Math.max(end, starts[at] + 1);
  const [from, to] = words[at];
  if (position >= wordEnd) return to;
  const part = (position - starts[at]) / (wordEnd - starts[at]);
  return from + Math.min(to - from, Math.max(0, Math.floor((to - from) * part)));
}

function spread(words: (readonly [number, number])[], start: number, end: number): number[] {
  const weights = words.map(([from, to]) => to - from + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let before = 0;
  return weights.map((w) => { const s = Math.floor(start + (end - start) * (before / total)); before += w; return s; });
}

const WORD_STAMP = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

/** When each word of [text] starts, from the `<mm:ss.xx>` stamps of an enhanced LRC [line] without its line stamps. */
export function wordStarts(line: string, text: string): number[] | undefined {
  const stamps = [...line.matchAll(WORD_STAMP)];
  if (!stamps.length) return undefined;
  const times: (number | undefined)[] = [];
  let letters = '';
  let now: number | undefined;
  let at = 0;
  for (const stamp of [...stamps, undefined]) {
    const end = stamp?.index ?? line.length;
    for (let i = at; i < end; i++) { letters += line[i]; times.push(now); }
    if (stamp) {
      const f = stamp[3] ?? '';
      const ms = f.length === 1 ? Number(f) * 100 : f.length === 2 ? Number(f) * 10 : Number(f.slice(0, 3).padEnd(3, '0') || 0);
      now = (Number(stamp[1]) * 60 + Number(stamp[2])) * 1000 + ms;
      at = stamp.index! + stamp[0].length;
    }
  }
  const lead = letters.indexOf(text);
  if (lead < 0) return undefined;
  const starts = [...text.matchAll(WORD)].map((m) => times[lead + m.index!]);
  return starts.every((s) => s != null) ? (starts as number[]) : undefined;
}
