import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HostedRoom, codeIn, toSong, toTrack, type Room, type View } from './together';
import type { Together, Track } from '../types';

const song = (n: number) => ({ provider: 'YOUTUBE_MUSIC', id: `video${n}xxxxx`, title: `Song ${n}`, artist: 'A', durationMs: 200_000, artwork: null, url: 'https://music.youtube.com/watch?v=x', item: `item${n}`, by: 'Bo' });

let now = 1_000_000;
let calls: string[];
let acts: any[];
let status: string;
let position: number;
let says: Together;
let said: string[];
let room: HostedRoom;
let push: (view: View) => void;
let view: View;

const make = (r: Partial<Room>): Room => ({ hostId: 7, everyone: true, queue: [song(1), song(2)], at: 0, playing: true, positionMs: 0, since: now + 5_000, ...r });

/** The server's clock is five seconds ahead of the tab's. */
const server = (async (url: string, init: RequestInit = {}) => {
  const path = new URL(url).pathname;
  const reply = (body: unknown, code = 200) => new Response(JSON.stringify(body), { status: code });
  if (path === '/api/time') return reply({ now: now + 5_000 });
  if (path === '/api/me') return reply({ user: { id: 7 } });
  if (path === '/api/rooms') return reply({ code: 'ABCDEF' }, 201);
  if (path === '/api/rooms/ZZZZZZ/events') return reply({ error: 'There is no room with that code' }, 404);
  if (path.endsWith('/events')) {
    const body = new ReadableStream({
      start(c) {
        push = (v) => c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify((view = v))}\n\n`));
        push(view);
      },
    });
    return new Response(body, { status: 200 });
  }
  if (init.method === 'POST') acts.push(JSON.parse(String(init.body)));
  return reply(view);
}) as typeof fetch;

const settle = () => new Promise((r) => setTimeout(r, 30));
const change = async (r: Partial<Room>) => {
  push({ ...view, version: view.version + 1, room: { ...view.room, ...r } });
  await settle();
};

beforeEach(() => {
  vi.stubGlobal('window', globalThis);
  now = 1_000_000;
  calls = [];
  acts = [];
  said = [];
  status = 'idle';
  position = 0;
  view = { code: 'ABCDEF', version: 1, now: 0, room: make({}), members: [{ id: 7, name: 'Ada', host: true }] };
  room = new HostedRoom({
    status: () => status,
    position: () => position,
    show: (t, i) => calls.push(`show ${t.length} ${i}`),
    start: (i) => { calls.push(`start ${i}`); status = 'playing'; },
    pause: () => { calls.push('pause'); status = 'paused'; },
    resume: () => { calls.push('resume'); status = 'playing'; },
    seek: (ms) => { calls.push(`seek ${ms}`); position = ms; },
    stop: () => { calls.push('stop'); status = 'idle'; },
  }, () => 'good', (t) => { says = t; }, (m) => said.push(m), server, () => now);
});

describe('a room in the hosted player', () => {
  it('plays the room’s song, and is put where the room is by the server’s clock', async () => {
    await room.join('abc-def');
    await settle();
    expect(calls).toEqual(['show 2 0', 'start 0']);
    expect(says).toMatchObject({ code: 'ABCDEF', isHost: true, mayControl: true });
    now += 10_000;
    position = 4_000;
    room.keep();
    expect(calls.at(-1)).toBe('seek 10000');
    // Not again until it has settled, and not at all once close.
    position = 8_000;
    now += 500;
    room.keep();
    expect(calls.filter((c) => c.startsWith('seek'))).toHaveLength(1);
    now += 4_000;
    position = 14_300;
    room.keep();
    expect(calls.filter((c) => c.startsWith('seek'))).toHaveLength(1);
  });

  it('follows the room’s changes, and never an older word of it', async () => {
    await room.join('ABCDEF');
    await settle();
    await change({ playing: false, positionMs: 30_000 });
    expect(calls.slice(-2)).toEqual(['pause', 'seek 30000']);
    await change({ playing: true, since: now + 5_000 });
    expect(calls.at(-1)).toBe('resume');
    await change({ at: 1, positionMs: 0 });
    expect(calls.at(-1)).toBe('start 1');
    const latest = view;
    push({ ...view, version: 1, room: make({ at: 0 }) });
    await settle();
    view = latest;
    expect(calls.at(-1)).toBe('start 1');
    await change({ at: 2, playing: false });
    expect(calls.at(-1)).toBe('stop');
  });

  it('presses are the room’s, in order', async () => {
    await room.join('ABCDEF');
    await settle();
    room.toggle();
    room.control({ type: 'next' });
    room.act({ type: 'seek', positionMs: 5 });
    room.ended();
    await settle();
    expect(acts.map((a) => a.type)).toEqual(['pause', 'next', 'seek', 'ended']);
    expect(calls).not.toContain('pause');
  });

  it('without the controls a pause is this listener’s own', async () => {
    view.room = make({ everyone: false, hostId: 8 });
    await room.join('ABCDEF');
    await settle();
    expect(() => room.control({ type: 'next' })).toThrow(/host/);
    room.toggle();
    expect(calls.at(-1)).toBe('pause');
    now += 5_000;
    room.keep();
    expect(calls.at(-1)).toBe('pause');
    room.toggle();
    expect(calls.at(-1)).toBe('resume');
    expect(acts).toEqual([]);
  });

  it('brings the song that is on into a room it starts', async () => {
    view.room = make({ queue: [], playing: false });
    await room.create({ track: toTrack(song(9))!, positionMs: 42_000 });
    await settle();
    expect(acts.map((a) => a.type)).toEqual(['add', 'seek']);
    expect(acts[0].track.title).toBe('Song 9');
  });

  it('says what stops it', async () => {
    await room.join('ZZZZZZ');
    await settle();
    expect(said).toContain('There is no room with that code');
    expect(says.code).toBeUndefined();
    expect(() => room.join('nonsense')).toThrow(/six/);
    await room.join('ABCDEF');
    await settle();
    room.leave();
    expect(room.inRoom).toBe(false);
  });

  it('reads codes and songs', () => {
    expect(codeIn(' abc def ')).toBe('ABCDEF');
    expect(codeIn('https://listen.noctorium.xyz/abcdef/')).toBe('ABCDEF');
    expect(codeIn('ABCDE0')).toBeUndefined();
    expect(toSong({ provider: 'BANDCAMP' } as Track)).toBeUndefined();
    expect(toTrack({ ...song(1), provider: 'NEW' })).toBeUndefined();
  });
});
