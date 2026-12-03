import { describe, expect, it } from 'vitest';
import { hourName, yearReview } from './year';
import type { AccountStats } from './pages/Stats';

// The same reply as Base's YearInReviewTest, so the pages agree.
const reply = {
  streams: 120, uniqueTracks: 80, artists: 30, msPlayed: 25_200_000,
  byProvider: [{ provider: 'YOUTUBE_MUSIC', streams: 60 }, { provider: 'YOUTUBE_VIDEO', streams: 30 }, { provider: 'SOUNDCLOUD', streams: 30 }],
  topTracks: ['A', 'B', 'C', 'D', 'E', 'F'].map((title, i) => ({ title, artist: 'X', streams: 9 - i })),
  topArtists: [{ artist: 'X', streams: 40, minutes: 0, tracks: 1 }],
  hourly: [{ hour: 9, streams: 3, minutes: 1 }, { hour: 21, streams: 40, minutes: 2 }],
  weekdays: [{ day: 5, streams: 50, minutes: 0 }, { day: 1, streams: 10, minutes: 0 }],
  streak: { current: 2, longest: 17 },
} as unknown as AccountStats;

describe('year in review', () => {
  it('reads the pages from the stats', () => {
    const r = yearReview(reply, 'Your year')!;
    expect(r.hours).toBe(7);
    expect(r.topTracks.map((t) => t.title)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(r.topService).toEqual(['YouTube Music', 75]);
    expect(r.longestStreak).toBe(17);
    expect(r.busiestHour).toBe(21);
    expect(r.busiestDay).toBe(5);
    expect(hourName(21)).toBe('9 pm');
  });

  it('has no year with too few plays', () => {
    expect(yearReview({ ...reply, streams: 5 }, 'Your year')).toBeNull();
  });
});
