/** As Base's Crossfade: when one song fades into the next. The fading itself is audio.ts's. */

export const CROSSFADE_MAX_SECONDS = 12;

/** What Settings offers, Off first. */
export const CROSSFADE_CHOICES = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12];

/**
 * Whether the next song should start now, [fadeMs] before this one ends, so the two overlap. Not for a song too
 * short to fade out of and back into, a stream with no end, an album, or repeat-one.
 */
export function startNextNow(at: {
  fadeMs: number;
  positionMs: number;
  durationMs: number;
  playing: boolean;
  hasNext: boolean;
  repeatOne: boolean;
  inAlbum?: boolean;
}): boolean {
  const fadeMs = Math.min(Math.max(at.fadeMs, 0), CROSSFADE_MAX_SECONDS * 1000);
  return fadeMs > 0 && at.hasNext && !at.repeatOne && !at.inAlbum && at.playing &&
    at.durationMs >= fadeMs * 3 && at.positionMs >= at.durationMs - fadeMs;
}
