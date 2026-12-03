import type { AccountStats } from './pages/Stats';

/* The year in review from the account's stats: a port of Base's account/YearInReview.kt. */

export interface YearReview {
  span: string;
  hours: number;
  streams: number;
  songs: number;
  topTracks: AccountStats['topTracks'];
  topArtists: AccountStats['topArtists'];
  /** The service played most, and its share of the plays out of a hundred. */
  topService?: [string, number];
  longestStreak: number;
  busiestHour?: number;
  /** 1 for Monday to 7 for Sunday. */
  busiestDay?: number;
}

/** Fewer plays than this is not a year to look back on. */
export const MIN_STREAMS = 20;

const SERVICE_NAMES: Record<string, string> = {
  YOUTUBE_MUSIC: 'YouTube Music', YOUTUBE_VIDEO: 'YouTube Music', SOUNDCLOUD: 'SoundCloud', BANDCAMP: 'Bandcamp', SPOTIFY: 'Spotify', VK: 'VK', LOCAL: 'Your files',
};

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function hourName(hour: number): string {
  if (hour === 0) return 'midnight';
  if (hour === 12) return 'noon';
  return `${((hour + 11) % 12) + 1} ${hour < 12 ? 'am' : 'pm'}`;
}

/** The pages for [stats] over [span], or null with too few plays. */
export function yearReview(stats: AccountStats, span: string): YearReview | null {
  if ((stats.streams ?? 0) < MIN_STREAMS) return null;
  const services: Record<string, number> = {};
  for (const p of stats.byProvider ?? []) {
    const name = SERVICE_NAMES[p.provider] ?? p.provider;
    services[name] = (services[name] ?? 0) + p.streams;
  }
  const ranked = Object.entries(services).sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((n, [, s]) => n + s, 0) || 1;
  // The busiest by plays where the reply has them, by minutes otherwise; the service sends both.
  const most = <T extends { streams?: number; minutes?: number }>(list: T[] = []) =>
    list.filter((x) => (x.streams ?? x.minutes ?? 0) > 0).sort((a, b) => (b.streams ?? b.minutes ?? 0) - (a.streams ?? a.minutes ?? 0))[0];
  return {
    span,
    hours: Math.floor((stats.msPlayed ?? 0) / 3_600_000),
    streams: stats.streams,
    songs: stats.uniqueTracks ?? 0,
    topTracks: (stats.topTracks ?? []).slice(0, 5),
    topArtists: (stats.topArtists ?? []).slice(0, 5),
    topService: ranked[0] ? [ranked[0][0], Math.floor((ranked[0][1] * 100) / total)] : undefined,
    longestStreak: stats.streak?.longest ?? 0,
    busiestHour: most(stats.hourly)?.hour,
    busiestDay: most(stats.weekdays)?.day,
  };
}
