import type { Together, Track } from '../types';

/*
 * Listen Together in the hosted player: the room on the Listen Together server, heard from as it changes, and this
 * tab's player kept where the room is. Noctorium does the same in its core (TogetherManager.kt); a change there is a
 * change here.
 */

export const LISTEN = import.meta.env.VITE_LISTEN_URL ?? 'https://listen.noctorium.xyz';

export interface RoomSong {
  provider: string; id: string; title: string; artist: string; durationMs?: number | null; artwork?: string | null; url: string; item: string; by: string;
}
export interface Room { hostId: number; everyone: boolean; queue: RoomSong[]; at: number; playing: boolean; positionMs: number; since: number; party?: boolean }
export interface View { code: string; version: number; now: number; room: Room; members: { id: number; name: string; avatar?: string | null; host: boolean }[] }

/** This tab's player, as much of it as a room needs. */
export interface Player {
  status(): string;
  position(): number;
  show(tracks: Track[], index: number): void;
  start(index: number): void;
  pause(): void;
  resume(): void;
  seek(positionMs: number): void;
  stop(): void;
}

export const CLOSE_ENOUGH_MS = 400;
export const SETTLE_MS = 3_000;
const MEASURE_AFTER_MS = 1_500;
const KEEP_EVERY_MS = 500;
const PROVIDERS = new Set(['YOUTUBE_MUSIC', 'YOUTUBE_VIDEO', 'SOUNDCLOUD']);

/** The room code in what somebody typed or pasted -- the code, spaced or dashed, or the room's address. */
export function codeIn(text: string): string | undefined {
  const last = text.trim().replace(/\/+$/, '').split('/').pop()!.split('?')[0];
  const code = last.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/.test(code) ? code : undefined;
}

export function toTrack(song: RoomSong): Track | undefined {
  if (!PROVIDERS.has(song.provider)) return undefined;
  const provider = song.provider as Track['provider'];
  return {
    key: `${provider}:${song.id}`, provider, id: song.id, title: song.title, artistLine: song.artist,
    artists: song.artist ? [{ id: song.artist, name: song.artist, provider }] : [],
    durationMs: song.durationMs ?? undefined, artworkUrl: song.artwork ?? undefined, sourceUrl: song.url,
  };
}

export function toSong(track: Track) {
  if (!PROVIDERS.has(track.provider)) return undefined;
  return { provider: track.provider, id: track.id, title: track.title, artist: track.artistLine, durationMs: track.durationMs, artwork: track.artworkUrl, url: track.sourceUrl };
}

export const positionAt = (room: Room, serverNow: number) => Math.max(0, room.playing ? room.positionMs + (serverNow - room.since) : room.positionMs);

/** The room says no. [over]: being in it is, too. */
class Refused extends Error {
  constructor(message: string, readonly over: boolean) {
    super(message);
  }
}

export class HostedRoom {
  private view?: View;
  private me = 0;
  private busy = false;
  private live = false;
  private message?: string;
  private offset = 0;
  private stop?: AbortController;
  private loaded?: string;
  private shown: RoomSong[] = [];
  private wasPlaying = false;
  private seekAt = 0;
  private measured = true;
  private lag = 0;
  private timer = 0;
  private sending: Promise<unknown> = Promise.resolve();

  constructor(
    private player: Player,
    private token: () => string | undefined,
    private emit: (together: Together) => void,
    private say: (message: string) => void,
    private http: typeof fetch = (...a) => fetch(...a),
    private clock: () => number = Date.now,
  ) {}

  get inRoom() { return !!this.view; }
  get room() { return this.view?.room; }
  get isHost() { return !!this.view && this.view.room.hostId === this.me; }
  get mayControl() { return this.isHost || !!this.view?.room.everyone; }

  send() {
    const v = this.view;
    const others = (v?.members.length ?? 1) - 1;
    const who = others <= 0 ? 'Just you so far. Send the code to your friends.' : others === 1 ? 'You and 1 other.' : `You and ${others} others.`;
    const controls = this.isHost && !v?.room.everyone ? 'You have the controls. Anyone can add songs.'
      : this.mayControl ? 'Everyone has the controls.' : 'The host has the controls. You can add songs.';
    this.emit({
      says: !v ? (this.busy ? 'Joining…' : 'Hear the same song at the same moment as your friends.') : this.live ? `${who} ${controls}${v.room.party ? ' Party: friends add songs from the code.' : ''}` : 'Reconnecting to the room…',
      code: v?.code, link: v && `${LISTEN}/${v.code}`, members: v?.members.map((m) => ({ ...m, avatar: m.avatar ?? undefined })) ?? [],
      isHost: this.isHost, mayControl: this.mayControl, everyone: v?.room.everyone ?? true, busy: this.busy, message: this.message,
      party: !!v?.room.party, partyLink: v?.room.party ? `${LISTEN}/party/${v.code}` : undefined,
    });
  }

  private async ask(method: string, path: string, body?: unknown, signal?: AbortSignal) {
    const token = this.token();
    let reply: Response;
    try {
      reply = await this.http(LISTEN + path, {
        method, signal, cache: 'no-store',
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error('The room could not be reached. Is this device online?');
    }
    const said = await reply.json().catch(() => ({}));
    if (!reply.ok) throw new Refused(said.error ?? `Listen Together answered ${reply.status}`, reply.status === 401 || reply.status === 404);
    return said;
  }

  create(first?: { track: Track; positionMs: number }) {
    return this.enter(async () => (await this.ask('POST', '/api/rooms', {})).code as string, first);
  }

  join(text: string) {
    const code = codeIn(text);
    if (!code) throw new Error('A room’s code is six letters and numbers');
    return this.enter(async () => code);
  }

  private async enter(find: () => Promise<string>, first?: { track: Track; positionMs: number }) {
    this.leave();
    if (!this.token()) throw new Error('Sign in to your Noctorium account to listen together');
    const stop = (this.stop = new AbortController());
    this.busy = true;
    this.message = undefined;
    this.send();
    try {
      this.me = Number((await this.ask('GET', '/api/me')).user.id);
      const code = await find();
      await this.readClock();
      if (stop.signal.aborted) return;
      this.timer = window.setInterval(() => this.keep(), KEEP_EVERY_MS);
      void this.stay(code, stop.signal, first);
    } catch (error) {
      this.over(error instanceof Error ? error.message : String(error));
      throw error;
    }
  }

  private async readClock() {
    let best = Infinity;
    for (let i = 0; i < 5; i++) {
      const sent = this.clock();
      const { now } = await this.ask('GET', '/api/time');
      const received = this.clock();
      if (received - sent >= best) continue;
      best = received - sent;
      this.offset = now - (sent + received) / 2;
    }
  }

  private async stay(code: string, signal: AbortSignal, first?: { track: Track; positionMs: number }) {
    let wait = 1_000;
    while (!signal.aborted) {
      try {
        await this.listen(code, signal, (view) => {
          wait = 1_000;
          this.take(view, true);
          if (first && !view.room.queue.length) {
            const { track, positionMs } = first;
            first = undefined;
            this.add(track, {});
            if (positionMs > 0) this.act({ type: 'seek', positionMs });
          }
        });
        await new Promise((r) => setTimeout(r, KEEP_EVERY_MS));
        continue;
      } catch (error) {
        if (signal.aborted) return;
        const why = error instanceof Error ? error.message : String(error);
        if ((error instanceof Refused && error.over) || !this.view) return this.over(why);
      }
      this.live = false;
      this.send();
      await new Promise((r) => setTimeout(r, wait));
      wait = Math.min(wait * 2, 15_000);
    }
  }

  private async listen(code: string, signal: AbortSignal, onView: (view: View) => void) {
    // Cut off when nothing is heard for twice as long as the server goes between saying it is there.
    const quiet = new AbortController();
    const end = () => quiet.abort();
    signal.addEventListener('abort', end);
    let watch = window.setTimeout(end, 45_000);
    try {
      const reply = await this.http(`${LISTEN}/api/rooms/${code}/events`, { headers: { Authorization: `Bearer ${this.token()}` }, signal: quiet.signal, cache: 'no-store' });
      if (!reply.ok || !reply.body) {
        const said = await reply.json().catch(() => ({}));
        throw new Refused(said.error ?? 'That room has ended', reply.status === 401 || reply.status === 404);
      }
      const reader = reply.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        window.clearTimeout(watch);
        watch = window.setTimeout(end, 45_000);
        text += value;
        for (let at; (at = text.indexOf('\n\n')) >= 0; text = text.slice(at + 2)) {
          const message = text.slice(0, at);
          if (/^event: ended$/m.test(message)) throw new Refused('The room has ended', true);
          const data = /^data: (.*)$/m.exec(message);
          if (data) onView(JSON.parse(data[1]));
        }
      }
    } finally {
      window.clearTimeout(watch);
      signal.removeEventListener('abort', end);
    }
  }

  private take(view: View, live: boolean) {
    if (this.view && view.version < this.view.version) return;
    this.view = view;
    this.busy = false;
    this.live ||= live;
    if (live) this.live = true;
    this.send();
    this.keep();
  }

  /** Makes the player what the room is: twice a second, and at once when the room changes. */
  keep() {
    const room = this.view?.room;
    if (!room) return;
    const now = this.clock();
    const song = room.queue[room.at];
    if (JSON.stringify(room.queue) !== JSON.stringify(this.shown) || this.loaded !== song?.item) {
      this.shown = room.queue;
      this.player.show(room.queue.map(toTrack).filter((t): t is Track => !!t), song ? this.indexOf(room, room.at) : -1);
    }
    if (!song) {
      if (this.loaded) this.player.stop();
      this.loaded = undefined;
      this.wasPlaying = false;
      return;
    }
    const wanted = positionAt(room, now + this.offset);
    if (song.item !== this.loaded) {
      if (!room.playing) {
        if (this.loaded || this.player.status() === 'playing') this.player.pause();
        this.wasPlaying = false;
        return;
      }
      this.loaded = song.item;
      this.wasPlaying = true;
      this.seekAt = now;
      this.measured = true;
      if (toTrack(song)) this.player.start(this.indexOf(room, room.at));
      else this.player.stop();
      return;
    }
    if (room.playing !== this.wasPlaying) {
      this.wasPlaying = room.playing;
      if (!room.playing) {
        this.player.pause();
        if (Math.abs(this.player.position() - wanted) > CLOSE_ENOUGH_MS) this.player.seek(wanted);
        return;
      }
      this.seekAt = now - SETTLE_MS;
      this.player.resume();
    }
    // Paused here alone, by the listener or their device, is left paused.
    if (!room.playing || this.player.status() !== 'playing') return;
    const actual = this.player.position();
    if (!this.measured && now - this.seekAt > MEASURE_AFTER_MS) {
      this.lag = Math.max(0, Math.min(1_500, this.lag + (wanted - actual) / 2));
      this.measured = true;
    }
    if (now - this.seekAt < SETTLE_MS || Math.abs(wanted - actual) < CLOSE_ENOUGH_MS) return;
    if (song.durationMs && wanted >= song.durationMs - 1_000) return;
    this.seekAt = now;
    this.measured = false;
    this.player.seek(wanted + this.lag);
  }

  private indexOf(room: Room, at: number) {
    return room.queue.slice(0, at).filter(toTrack).length;
  }

  act(action: Record<string, unknown>, quiet = false) {
    const code = this.view?.code;
    if (!code) return;
    // One at a time, so that a room is told things in the order they were pressed.
    this.sending = this.sending.then(async () => {
      if (this.view?.code !== code) return;
      try {
        const view = await this.ask('POST', `/api/rooms/${code}`, action);
        if (this.view?.code === code) this.take(view, false);
      } catch (error) {
        if (!quiet) this.say(error instanceof Error ? error.message : String(error));
      }
    });
  }

  /** An action only for whoever has the controls. */
  control(action: Record<string, unknown>) {
    if (!this.mayControl) throw new Error('Only the host has the controls in this room. You can still add songs.');
    this.act(action);
  }

  add(track: Track, how: { next?: boolean; now?: boolean }) {
    const song = toSong(track);
    if (!song) throw new Error('A room plays songs from YouTube Music, YouTube and SoundCloud');
    this.act({ type: 'add', track: song, ...how });
  }

  item(index: number) {
    return this.shown.filter(toTrack)[index]?.item;
  }

  toggle() {
    const room = this.view?.room;
    if (!room) return;
    if (!room.queue[room.at]) throw new Error('Add a song to start');
    const status = this.player.status();
    if (!room.playing) return this.control({ type: 'play' });
    if (status === 'paused') {
      this.seekAt = 0;
      return this.player.resume();
    }
    if (status === 'idle' || status === 'error') {
      this.loaded = undefined;
      return this.keep();
    }
    // Without the controls, a pause is this listener's alone.
    if (this.mayControl) this.act({ type: 'pause' });
    else this.player.pause();
  }

  ended() {
    if (this.loaded) this.act({ type: 'ended', item: this.loaded }, true);
  }

  private over(message?: string) {
    this.stop?.abort();
    window.clearInterval(this.timer);
    this.stop = undefined;
    this.view = undefined;
    this.busy = this.live = this.wasPlaying = false;
    this.loaded = undefined;
    this.shown = [];
    this.message = message;
    if (message) this.say(message);
    this.send();
  }

  /** Leaves. The music plays on here, as this listener's own. */
  leave() {
    const code = this.view?.code;
    const token = this.token();
    this.over();
    if (code && token) void this.http(`${LISTEN}/api/rooms/${code}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => undefined);
  }
}
