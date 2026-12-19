import type { Lyrics, LyricLine, LyricsSource } from '../types';

/** The lyrics to show: the source chosen in Noctorium, else the first that found any; synced ones first. */
export function lyricsShown(lyrics: Lyrics | undefined): LyricsSource | undefined {
  const found = (lyrics?.sources ?? []).filter((s) => s.status === 'found' && s.lines.length > 0);
  return found.find((s) => s.provider === lyrics?.selected || s.name === lyrics?.selected)
    ?? found.find((s) => s.synced)
    ?? found[0];
}

/** The line being sung at [positionMs]: the last one started by then, or -1 before the first. */
export function activeLine(lines: LyricLine[], positionMs: number): number {
  let active = -1;
  lines.forEach((line, index) => {
    if (line.startMs !== undefined && line.startMs <= positionMs) active = index;
  });
  return active;
}
