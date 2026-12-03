/*
 * Moods and the radio's mix of new songs and the listener's own: Base's radio/Radio.kt in TypeScript, for the hosted
 * player. A change there is a change here.
 */
import type { Track } from './types';

/** A mood's name, and what YouTube Music is searched for to find a song to start its radio from. */
export const MOODS: { id: string; label: string; search: string }[] = [
  { id: 'FOCUS', label: 'Focus', search: 'focus instrumental' },
  { id: 'GYM', label: 'Gym', search: 'workout motivation songs' },
  { id: 'CHILL', label: 'Chill', search: 'chill vibes songs' },
  { id: 'PARTY', label: 'Party', search: 'party hits' },
  { id: 'SLEEP', label: 'Sleep', search: 'calm sleep music' },
  { id: 'SAD', label: 'Sad', search: 'sad songs' },
  { id: 'HAPPY', label: 'Happy', search: 'happy upbeat songs' },
];

export const RADIO_MIXES: [number, string][] = [[0, 'All new'], [25, 'A quarter yours'], [50, 'Half yours'], [75, 'Mostly yours'], [100, 'All yours']];

const MIN_SONGS = 25;
const loose = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * [fresh] with about [percent] in a hundred of the songs from [familiar] instead, spread evenly: the listener's own
 * songs by an artist the radio plays first, then the rest in their order. Nothing in [out], and no song twice.
 */
export function mixRadio(fresh: Track[], familiar: Track[], percent: number, out: Set<string> = new Set(), random = Math.random): Track[] {
  const share = Math.min(Math.max(Math.round(percent), 0), 100);
  const seen = new Set<string>();
  const once = (t: Track) => !out.has(t.key) && !seen.has(t.key) && !!seen.add(t.key);
  const radio = fresh.filter(once);
  if (!share) return radio;
  const artists = new Set(radio.flatMap((t) => t.artists.map((a) => loose(a.name))));
  const mine = familiar.filter(once);
  const near = mine.filter((t) => t.artists.some((a) => artists.has(loose(a.name))));
  const own = [...near.map((t) => [random(), t] as const).sort((a, b) => a[0] - b[0]).map(([, t]) => t), ...mine.filter((t) => !near.includes(t))];
  const total = Math.max(radio.length, MIN_SONGS);
  const ownCount = Math.min(own.length, Math.round((total * share) / 100));
  const freshCount = Math.min(radio.length, Math.round((total * (100 - share)) / 100));
  const size = ownCount + freshCount;
  const result: Track[] = [];
  let o = 0, f = 0;
  while (o < ownCount || f < freshCount) {
    const step = o + f + 1;
    const ownDue = o < ownCount && (f >= freshCount || Math.floor((step * ownCount) / size) > o);
    result.push(ownDue ? own[o++] : radio[f++]);
  }
  return result;
}
