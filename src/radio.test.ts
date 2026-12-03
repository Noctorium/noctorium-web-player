import { describe, expect, it } from 'vitest';
import { mixRadio } from './radio';
import type { Track } from './types';

const song = (id: string, artist: string): Track =>
  ({ key: `YOUTUBE_MUSIC:${id}`, provider: 'YOUTUBE_MUSIC', id, title: id, artists: [{ id: artist, name: artist, provider: 'YOUTUBE_MUSIC' }], artistLine: artist, sourceUrl: '' });

// The same cases as Base's RadioMixTest, so the two mixes agree.
describe('a radio mix', () => {
  const fresh = [...Array.from({ length: 30 }, (_, i) => song(`n${i + 1}`, `Stranger ${i + 1}`)), song('n0', 'Saltmarsh')];
  const own = [song('o1', 'Nobody'), song('o2', 'Saltmarsh'), song('o3', 'Nobody'), song('n1', 'Stranger 1')];

  it('is the new songs alone at 0', () => {
    expect(mixRadio(fresh, own, 0)).toEqual(fresh);
  });

  it('spreads the share asked for, own songs by the radio’s artists first', () => {
    const mixed = mixRadio(fresh, own, 10, new Set(), () => 0.5);
    expect(mixed.filter((t) => t.id.startsWith('o')).map((t) => t.id)).toEqual(['o2', 'o1', 'o3']);
    expect(mixed).toHaveLength(31);
    expect(new Set(mixed.map((t) => t.key)).size).toBe(31);
    expect(mixed.findIndex((t) => t.id.startsWith('o'))).toBeGreaterThan(3);
  });

  it('is only the listener’s own at 100, and never a thumbed-down song', () => {
    expect(mixRadio(fresh, own, 100, new Set([own[0].key])).map((t) => t.id)).toEqual(['o2', 'o3']);
    expect(mixRadio(fresh, own, 0, new Set([fresh[0].key])).some((t) => t.key === fresh[0].key)).toBe(false);
  });
});
