import { describe, expect, it } from 'vitest';
import { logPlay, smartTracks, type Plays } from './smart';
import type { Track } from './types';

const DAY = 86_400_000;
const now = 100 * DAY;
const song = (key: string, durationMs?: number, provider: Track['provider'] = 'YOUTUBE_MUSIC'): Track =>
  ({ key, provider, id: key, title: key, artists: [{ id: key, name: `Artist ${key}`, provider }], artistLine: '', durationMs, sourceUrl: '' });

describe('smart playlists', () => {
  const a = song('a', 120_000), b = song('b', 300_000), c = song('c', 100_000, 'YOUTUBE_VIDEO');
  let plays: Plays = {};
  plays = logPlay(plays, a, now - 200 * DAY);
  plays = logPlay(plays, a, now - DAY);
  plays = logPlay(plays, a, now - 2 * DAY);
  plays = logPlay(plays, b, now - 50 * DAY);
  const playlists = [{ id: 'p', title: 'P', tracks: [c] }];
  const liked = (t: Track) => t.key === 'b';

  it('keeps each song once, newest listen first', () => {
    expect(Object.keys(plays)).toEqual(['b', 'a']);
    expect(plays.a.at).toEqual([now - 2 * DAY, now - DAY, now - 200 * DAY]);
  });

  it('matches every rule or any, and orders and limits', () => {
    const keys = (rules: Parameters<typeof smartTracks>[0]) => smartTracks(rules, plays, playlists, liked, now).map((t) => t.key);
    expect(keys({ rules: [{ kind: 'PLAYED_WITHIN_DAYS', number: 30 }, { kind: 'PLAYED_AT_LEAST', number: 3 }] })).toEqual(['a']);
    expect(keys({ rules: [{ kind: 'LIKED' }, { kind: 'NOT_PLAYED_WITHIN_DAYS', number: 30 }] })).toEqual(['b']);
    expect(keys({ rules: [{ kind: 'LIKED' }, { kind: 'SHORTER_THAN_SECONDS', number: 110 }], matchAll: false, order: 'TITLE' })).toEqual(['b', 'c']);
    expect(keys({ rules: [{ kind: 'SERVICE', text: 'YOUTUBE_MUSIC' }], order: 'TITLE' })).toEqual(['a', 'b', 'c']);
    expect(keys({ rules: [{ kind: 'NEW_WITHIN_DAYS', number: 60 }] })).toEqual(['b']);
    expect(keys({ rules: [{ kind: 'ARTIST', text: 'artist C' }] })).toEqual(['c']);
    expect(keys({ order: 'MOST_PLAYED', limit: 2 })).toEqual(['a', 'b']);
  });
});
