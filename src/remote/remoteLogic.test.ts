import { describe, expect, it } from 'vitest';
import { activeLine, lyricsShown } from './remoteLogic';
import type { LyricsSource } from '../types';

const source = (name: string, synced: boolean, status: LyricsSource['status'] = 'found'): LyricsSource =>
  ({ provider: name, name, status, synced, lines: [{ text: 'a', startMs: 0 }] });

describe('the remote lyrics', () => {
  it('shows the chosen source, else a synced one, else any that found lyrics', () => {
    const plain = source('plain', false);
    const synced = source('synced', true);
    expect(lyricsShown({ loading: false, sources: [plain, synced], selected: 'plain' })).toBe(plain);
    expect(lyricsShown({ loading: false, sources: [plain, synced] })).toBe(synced);
    expect(lyricsShown({ loading: false, sources: [source('none', true, 'not_found'), plain] })).toBe(plain);
    expect(lyricsShown(undefined)).toBeUndefined();
  });

  it('follows the line being sung', () => {
    const lines = [{ text: 'one', startMs: 1000 }, { text: 'two', startMs: 3000 }, { text: 'three', startMs: 5000 }];
    expect(activeLine(lines, 500)).toBe(-1);
    expect(activeLine(lines, 1000)).toBe(0);
    expect(activeLine(lines, 4999)).toBe(1);
    expect(activeLine(lines, 60_000)).toBe(2);
  });
});
