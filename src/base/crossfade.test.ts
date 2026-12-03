import { describe, expect, it } from 'vitest';
import { startNextNow } from './crossfade';

const at = (positionMs: number, more: Partial<Parameters<typeof startNextNow>[0]> = {}) =>
  startNextNow({ fadeMs: 5000, positionMs, durationMs: 200_000, playing: true, hasNext: true, repeatOne: false, ...more });

describe('crossfade', () => {
  it("starts the next song the fade's length before the end", () => {
    expect(at(194_999)).toBe(false);
    expect(at(195_000)).toBe(true);
  });

  it('never fades when off, with nothing next, on repeat-one, in an album, paused or for a short song', () => {
    expect(at(199_000, { fadeMs: 0 })).toBe(false);
    expect(at(199_000, { hasNext: false })).toBe(false);
    expect(at(199_000, { repeatOne: true })).toBe(false);
    expect(at(199_000, { inAlbum: true })).toBe(false);
    expect(at(199_000, { playing: false })).toBe(false);
    expect(at(14_000, { durationMs: 14_000 })).toBe(false);
  });
});
