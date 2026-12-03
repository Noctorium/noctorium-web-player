/*
 * Smart playlists: Base's SmartPlaylist.kt in TypeScript, for the hosted player's own playlists, and the labels and
 * ready-made ones the page shows for either backend. A change there is a change here.
 */
import type { LocalPlaylist, Track } from './types';

export type SmartRuleKind =
  | 'LIKED' | 'NOT_LIKED' | 'PLAYED_WITHIN_DAYS' | 'NOT_PLAYED_WITHIN_DAYS' | 'NEW_WITHIN_DAYS' | 'PLAYED_AT_LEAST'
  | 'SERVICE' | 'ARTIST' | 'SHORTER_THAN_SECONDS' | 'LONGER_THAN_SECONDS';
export type SmartOrder = 'MOST_PLAYED' | 'LAST_PLAYED' | 'LONGEST_AGO' | 'RANDOM' | 'TITLE';
export interface SmartRule { kind: SmartRuleKind; number?: number; text?: string }
export interface SmartRules { rules?: SmartRule[]; matchAll?: boolean; limit?: number; order?: SmartOrder }

export const RULE_LABELS: Record<SmartRuleKind, string> = {
  LIKED: 'Liked', NOT_LIKED: 'Not liked', PLAYED_WITHIN_DAYS: 'Played in the last … days', NOT_PLAYED_WITHIN_DAYS: 'Not played in the last … days',
  NEW_WITHIN_DAYS: 'First played in the last … days', PLAYED_AT_LEAST: 'Played at least … times', SERVICE: 'From the service',
  ARTIST: 'By the artist', SHORTER_THAN_SECONDS: 'Shorter than … seconds', LONGER_THAN_SECONDS: 'Longer than … seconds',
};
export const ORDER_LABELS: Record<SmartOrder, string> = {
  MOST_PLAYED: 'Most played', LAST_PLAYED: 'Played most lately', LONGEST_AGO: 'Played longest ago', RANDOM: 'Shuffled', TITLE: 'By title',
};
export const MAX_LIMIT = 500;

export const READY_MADE: [string, SmartRules][] = [
  ['On repeat', { rules: [{ kind: 'PLAYED_WITHIN_DAYS', number: 30 }, { kind: 'PLAYED_AT_LEAST', number: 3 }], limit: 50 }],
  ['Forgotten likes', { rules: [{ kind: 'LIKED' }, { kind: 'NOT_PLAYED_WITHIN_DAYS', number: 90 }], order: 'RANDOM' }],
  ['New to you', { rules: [{ kind: 'NEW_WITHIN_DAYS', number: 7 }], order: 'LAST_PLAYED' }],
  ['Rediscover', { rules: [{ kind: 'PLAYED_AT_LEAST', number: 3 }, { kind: 'NOT_PLAYED_WITHIN_DAYS', number: 60 }], order: 'RANDOM' }],
  ['Short songs', { rules: [{ kind: 'SHORTER_THAN_SECONDS', number: 150 }], order: 'RANDOM' }],
  ['Liked mix', { rules: [{ kind: 'LIKED' }], limit: 100, order: 'RANDOM' }],
];

/** A new rule of [kind], with a value to start from: the desktop's. */
export function freshRule(kind: SmartRuleKind): SmartRule {
  switch (kind) {
    case 'PLAYED_WITHIN_DAYS': case 'NOT_PLAYED_WITHIN_DAYS': return { kind, number: 30 };
    case 'NEW_WITHIN_DAYS': return { kind, number: 7 };
    case 'PLAYED_AT_LEAST': return { kind, number: 3 };
    case 'SHORTER_THAN_SECONDS': return { kind, number: 150 };
    case 'LONGER_THAN_SECONDS': return { kind, number: 360 };
    case 'SERVICE': return { kind, text: 'YOUTUBE_MUSIC' };
    default: return { kind };
  }
}

/** Kotlin leaves out what is at its default, so a reply's rules are filled in here. */
export function full(rules: SmartRules): Required<SmartRules> {
  return { rules: rules.rules ?? [], matchAll: rules.matchAll ?? true, limit: rules.limit ?? 50, order: rules.order ?? 'MOST_PLAYED' };
}

/** A song's listens, newest first, by its key. */
export type Plays = Record<string, { track: Track; at: number[] }>;

const DAY_MS = 86_400_000;
const YOUTUBE = ['YOUTUBE_MUSIC', 'YOUTUBE_VIDEO'];
const loose = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** The songs [rules] choose from every song known here: the play log's and the playlists'. */
export function smartTracks(
  given: SmartRules, plays: Plays, playlists: (LocalPlaylist & { smart?: SmartRules })[], isLiked: (t: Track) => boolean,
  now = Date.now(), random = Math.random,
): Track[] {
  const rules = full(given);
  const known = new Map<string, { track: Track; at: number[] }>(Object.entries(plays));
  playlists.filter((p) => !p.smart).flatMap((p) => p.tracks).forEach((t) => { if (!known.has(t.key)) known.set(t.key, { track: t, at: [] }); });
  const matches = (rule: SmartRule, song: { track: Track; at: number[] }) => {
    const n = rule.number ?? 0, since = now - n * DAY_MS, length = song.track.durationMs;
    switch (rule.kind) {
      case 'LIKED': return isLiked(song.track);
      case 'NOT_LIKED': return !isLiked(song.track);
      case 'PLAYED_WITHIN_DAYS': return song.at.some((t) => t >= since);
      case 'NOT_PLAYED_WITHIN_DAYS': return !song.at.some((t) => t >= since);
      case 'NEW_WITHIN_DAYS': return song.at.length > 0 && song.at[song.at.length - 1] >= since;
      case 'PLAYED_AT_LEAST': return song.at.length >= n;
      case 'SERVICE': return song.track.provider === rule.text || (YOUTUBE.includes(song.track.provider) && YOUTUBE.includes(rule.text ?? ''));
      case 'ARTIST': return !!rule.text?.trim() && song.track.artists.some((a) => loose(a.name) === loose(rule.text!));
      case 'SHORTER_THAN_SECONDS': return !!length && length < n * 1000;
      case 'LONGER_THAN_SECONDS': return !!length && length > n * 1000;
    }
  };
  const chosen = [...known.values()].filter((song) => {
    const answers = rules.rules.map((r) => matches(r, song));
    return !answers.length || (rules.matchAll ? answers.every(Boolean) : answers.some(Boolean));
  });
  const last = (s: { at: number[] }) => s.at[0] ?? 0;
  const ordered = rules.order === 'MOST_PLAYED' ? chosen.sort((a, b) => b.at.length - a.at.length)
    : rules.order === 'LAST_PLAYED' ? chosen.sort((a, b) => last(b) - last(a))
    : rules.order === 'LONGEST_AGO' ? chosen.sort((a, b) => last(a) - last(b))
    : rules.order === 'TITLE' ? chosen.sort((a, b) => a.track.title.toLowerCase().localeCompare(b.track.title.toLowerCase()))
    : chosen.map((s) => [random(), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  return ordered.slice(0, Math.min(Math.max(rules.limit, 1), MAX_LIMIT)).map((s) => s.track);
}

/** One more listen of [track] in [plays], newest first; at most [songs] songs and 200 listens each are kept. */
export function logPlay(plays: Plays, track: Track, at = Date.now(), songs = 2000): Plays {
  const before = plays[track.key]?.at ?? [];
  const next: Plays = { [track.key]: { track, at: [at, ...before].slice(0, 200) } };
  for (const [key, song] of Object.entries(plays)) {
    if (key !== track.key && Object.keys(next).length < songs) next[key] = song;
  }
  return next;
}
