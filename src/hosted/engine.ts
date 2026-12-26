import type {
  Command, Home, Library, Likes, LocalPlaylist, Lyrics, Playback, Playlist, Queue, Search, Section, Service, Settings, State, Track,
  ArtistPage,
} from '../types';
import { audio } from '../audio';
import { go } from '../router';
import { libraryOrder, likeKey } from '../util';
import { seekBarStyles } from '../seekbar';
import { sound } from '../sound';
import * as VolumeBoost from '../base/volumeBoost';
import { parse as parseBangs } from '../base/searchBangs';
import { describe as describeFormat, queueDurationMs, type StreamFormat } from '../base/streamFormat';
import { DEFAULT_QUEUE_COLUMNS, HOME_LAYOUTS, HOME_PLAYS, ICON_SETS, normalisedColumns, QUEUE_COLUMNS, SERVICE_BADGE_STYLES, VISUALISER_STYLES, APP_ICON_STYLES } from '../base/looks';
import { version } from '../../package.json';
import { ask } from './api';
import { choose, findLyrics } from './lyrics';
import { HostedAccount, listenCounts } from './account';
import { HostedRoom } from './together';
import { everything, forget, load, save } from './store';
import { accents, colours, coverColour, customTheme, themes, wantsArtwork } from './themes';
import { changeMore, moreOf, readDayAndNight, type KeptMore } from './more';
import { dueTheme, pickedTheme } from '../base/more';
import { CROSSFADE_MAX_SECONDS, startNextNow } from '../base/crossfade';
import { youtube } from './youtube';
import { logPlay, smartTracks, type Plays, type SmartRules } from '../smart';
import { MOODS, mixRadio } from '../radio';
import { downsample, findTikTok, FROM_TIKTOK, SONG_FIND_RATE } from '../songFind';

/*
 * Noctorium for the hosted player: what `noctorium web` does on a computer, done in the browser instead.
 *
 * The page talks to this exactly as it talks to `noctorium web` -- the same commands in, the same parts of the
 * state out -- so every screen is the same screen. What differs is underneath: there are no accounts here, so
 * likes, playlists, pins and what played lately are kept in this browser; search, playlists and radios come from
 * the hosted player's own small API (api/music.ts); and the audio is played by the browser from the services
 * themselves -- SoundCloud through the audio element, YouTube through YouTube's own embedded player.
 */

export interface Store {
  state: State;
  part<K extends keyof State>(name: K, data: State[K]): void;
  notice(text: string, tone?: 'normal' | 'good' | 'bad'): void;
}

interface Prefs {
  /** When each playlist was last played from, by `local:<id>` or a service playlist's key: the Library puts the latest first. */
  playedAt?: Record<string, number>;
  /** Playlists pinned to the top of the Library, by the same keys, in pin order. */
  pinnedPlaylists?: string[];
  /** A music link pasted into the search box plays at once, with no Enter. Off unless switched on. */
  playLinksFromSearch?: boolean;
  theme: string;
  accent: string;
  progressBarStyle: string;
  timeDisplay: string;
  animations: boolean;
  taskbarClock: boolean;
  lyricsProvider?: string;
  autoplay: boolean;
  /** Seconds one song fades into the next; 0 or missing for none. Not for YouTube's own player, which cannot overlap. */
  crossfade?: number;
  /** How much of a radio is the listener's own songs, out of a hundred; 0, all new, unless chosen. */
  radioMix?: number;
  /** Voice down, out of a hundred: see sound.setVoiceDown. */
  voiceDown?: number;
  volume: number;
  muted: boolean;
  listenbrainzToken?: string;
  listenbrainzUser?: string;
  /** The booster's level, and the one its button goes back to; kept over a reload, as Noctorium keeps them. */
  boostPercent: number;
  lastBoostPercent: number;
  visualiser: string;
  queueColumns: string[];
  statusBar: boolean;
  iconSet: string;
  homePlay: string;
  /** How Home is laid out, as Base's HomeLayout. */
  homeLayout?: string;
  /** Whether the first-time setup is finished or skipped: see firstVisit below. */
  setupDone?: boolean;
  /** The artists and moods the setup was told about, as Base's Taste. */
  taste?: { artists: string[]; moods: string[] };
  /** The services' badges with their marks, or with their letters, as Base's ServiceBadgeStyle. */
  serviceBadgeStyle: string;
  /** Noctorium's own icon, as Base's AppIconStyle; the new one when not chosen. */
  appIconStyle?: string;
  /** Where Settings is: beside the picture at the top, or among the pages. */
  settingsButton?: 'home' | 'toolbar';
  /** What came with 0.50: see hosted/more.ts. */
  more?: KeptMore;
}

const DEFAULTS: Prefs = {
  theme: 'NOCTORIUM_NIGHT', accent: 'THEME', progressBarStyle: 'MINIMAL', timeDisplay: 'TOTAL', animations: true,
  taskbarClock: true, autoplay: true, volume: 0.72, muted: false, boostPercent: VolumeBoost.OFF_PERCENT,
  lastBoostPercent: VolumeBoost.FIRST_PERCENT, visualiser: 'BARS', queueColumns: DEFAULT_QUEUE_COLUMNS, statusBar: true,
  iconSet: 'STANDARD', homePlay: 'AUTOPLAY', serviceBadgeStyle: 'MARKS',
};

/**
 * The searches the hosted player can make; Bandcamp, Spotify, Apple Music, Deezer and Tidal are Noctorium's, on a
 * computer or a phone.
 */
const SEARCHABLE = new Set<Search['mode']>(['HYBRID', 'YOUTUBE_MUSIC', 'SOUNDCLOUD', 'YOUTUBE_VIDEO']);

const LIKED = 'liked';

/** How far into a song Previous goes back to its start rather than to the song before: Base's figure. */
export const PREVIOUS_RESTARTS_AFTER_MS = 5000;
const isYouTube = (t: Track) => t.provider === 'YOUTUBE_MUSIC' || t.provider === 'YOUTUBE_VIDEO';

class Problem extends Error {}

const minuteOfDay = () => { const now = new Date(); return now.getHours() * 60 + now.getMinutes(); };

/** No search yet, in [mode]. */
function searchFrom(mode: Search['mode']): Search {
  return { query: '', mode, activeSearchMode: mode, loading: false, tracks: [], playlists: [], albums: [], artists: [] };
}

function shuffled<T>(items: T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function move<T>(items: T[], from: number, to: number): T[] {
  const out = items.slice();
  if (from < 0 || from >= out.length || to < 0 || to >= out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}

export class HostedEngine {
  // Before anything is read: whether this browser has kept anything of Noctorium's at all. Nothing is a first visit,
  // the one time the setup is offered; somebody who used the player before there was a setup is never shown it.
  private readonly firstVisit = Object.keys(everything()).length === 0;
  private prefs: Prefs = { ...DEFAULTS, ...load<Partial<Prefs>>('prefs', {}) };
  private likes: Track[] = load('likes', []);
  private playlists: LocalPlaylist[] = load('playlists', []);
  private saved: Playlist[] = load('saved', []);
  private pinned: Track[] = load('pinned', []);
  private recent: Track[] = load('recent', []);
  /** Every song's listens, for smart playlists; and what each smart one chose when last opened. */
  private played: Plays = load('played', {});
  private smartNow: Record<string, Track[]> = {};
  private queue: Queue = load('queue', { tracks: [], currentIndex: -1, shuffle: false, repeat: 'off' } as Queue);
  private unshuffled?: Track[] = load<Track[] | undefined>('unshuffled', undefined);
  private playback: Playback;
  private generation = 0;
  private search: Search = searchFrom(load<Search['mode']>('searchMode', 'HYBRID'));
  private searchId = 0;
  private sections: Section[] = [];
  private homeLoading = false;
  private homeError?: string;
  private filter: string = load('homeFilter', 'all');
  private open?: Playlist;
  private openLoading = false;
  private openError?: string;
  private openWanted?: string;
  private lyrics: Lyrics = { loading: false, sources: [] };
  /** The playing cover's colour, for the artwork's accent and Afterglow's light: see refreshArtwork. */
  private artworkColour?: string;
  /** Playlists seen on a card or in search, so one opened from there keeps the title the card showed. */
  private known = new Map<string, Playlist>();
  private fetched = new Map<string, { playlist: Playlist; at: number }>();
  private streams = new Map<string, { url: string; hls: boolean; mime?: string; at: number }>();
  private pendingSeek?: number;
  private sleepEndsAt?: number;
  private sleepAtEnd = false;
  private sleepTimer = 0;
  private listenbrainz: Service;
  private scrobbles = 0;
  /** This play's listening, for ListenBrainz: when it began, how much was heard, whether it was sent. */
  private listen = { generation: -1, startedAt: 0, heardMs: 0, lastAt: 0, nowPlaying: false, sent: false, counted: false };
  /** The Noctorium account, signed in or not; see account.ts. */
  private account!: HostedAccount;
  /** The room this tab is in, with other people; see together.ts. */
  private together!: HostedRoom;
  /** When the player last said where it is, which emitting the playback again does not change. */
  private positionSaid = 0;
  private savePosition = 0;
  /** The music stops when this song ends; see ended(). Not kept over a reload, as Noctorium does not keep it. */
  private stopAfter = false;
  /** What is known of the SoundCloud stream playing: its MIME type from SoundCloud, and what hls.js found. */
  private format: StreamFormat = {};
  /** The radio after the queue's last song, asked for while it plays so the next song starts without a wait. */
  private radio?: { key: string; tracks: Promise<Track[]> };

  constructor(private store: Store) {
    this.prefs.queueColumns = normalisedColumns(this.prefs.queueColumns ?? DEFAULT_QUEUE_COLUMNS);
    this.prefs.boostPercent = VolumeBoost.clamp(this.prefs.boostPercent);
    if (this.firstVisit && this.prefs.setupDone === undefined) {
      this.prefs.setupDone = false;
      this.savePrefs();
    }
    const current = this.queue.tracks[this.queue.currentIndex];
    this.playback = {
      status: 'idle', track: current, volume: this.prefs.volume, positionMs: current ? load('position', 0) : 0,
      durationMs: current?.durationMs ?? 0, muted: this.prefs.muted, boost: false, output: 'browser', sleep: { kind: 'off' }, at: Date.now(),
    };
    this.listenbrainz = this.prefs.listenbrainzToken
      ? { status: 'connected', username: this.prefs.listenbrainzUser }
      : { status: 'disconnected' };
  }

  start() {
    // A reload keeps the boost, as a restart does in Noctorium; the browser starts it with the sound, at a tap.
    if (VolumeBoost.isOn(this.prefs.boostPercent)) audio.command({ command: 'boost', generation: this.generation, percent: this.prefs.boostPercent });
    if (this.prefs.voiceDown) audio.command({ command: 'voiceDown', generation: this.generation, percent: this.prefs.voiceDown });
    sound.subscribe(() => this.emitPlayback());
    this.account = new HostedAccount(
      (account) => this.store.part('account', account),
      () => (this.prefs.listenbrainzToken ? ['listenbrainz'] : []),
      (people) => this.store.part('people', people),
    );
    this.account.people.send();
    this.account.start();
    this.together = new HostedRoom({
      status: () => this.playback.status,
      position: () => this.playback.positionMs + (this.playback.status === 'playing' ? Math.min(Date.now() - this.positionSaid, 60_000) : 0),
      show: (tracks, index) => {
        this.unshuffled = undefined;
        this.queue = { ...this.queue, tracks, currentIndex: index, shuffle: false, repeat: 'off', origin: undefined };
        this.emitQueue();
      },
      start: (index) => {
        this.positionSaid = Date.now();
        // The song before is silent while the next is found; nobody else is hearing it.
        if (this.playback.status === 'playing') this.sink().command({ command: 'pause', generation: this.generation });
        void this.playIndex(index);
      },
      pause: () => {
        this.sink().command({ command: 'pause', generation: this.generation });
        this.setPlayback({ status: 'paused' });
      },
      resume: () => this.sink().command({ command: 'play', generation: this.generation }),
      seek: (positionMs) => {
        this.positionSaid = Date.now();
        this.seek(positionMs);
      },
      stop: () => {
        this.sink().command({ command: 'stop', generation: this.generation });
        this.generation++;
        this.setPlayback({ status: 'idle', positionMs: 0 });
      },
    }, () => this.account.token, (together) => this.store.part('together', together), (message) => this.store.notice(message));
    this.together.send();
    this.emitSettings();
    this.emitPlayback();
    this.emitQueue();
    this.emitLibrary();
    this.emitLikes();
    this.emitHome();
    this.store.part('search', this.search);
    this.store.part('lyrics', this.lyrics);
    this.loadHome();
    // The day and the night turn by themselves.
    this.turnTheme();
    window.setInterval(() => this.turnTheme(), 30_000);
    window.addEventListener('pagehide', () => this.persistPosition());
  }

  // ------------------------------------------------------------ parts

  /** Whether the device is dark, as the page sees it, for a theme that turns with it. */
  private systemDark?: boolean;

  /** Puts on the theme that is due, if another is on. */
  private turnTheme() {
    const due = dueTheme(readDayAndNight(this.prefs.more?.dayAndNight), minuteOfDay(), this.systemDark);
    if (!due || due === this.prefs.theme) return;
    this.prefs.theme = due;
    this.savePrefs();
    this.refreshArtwork();
  }

  /** One of 0.50's commands, and true, or false for a command that is not one. */
  private changeMore(c: Command): boolean {
    let after: Prefs | undefined;
    try {
      after = changeMore(this.prefs, c as Record<string, unknown>, colours(this.prefs.theme, this.prefs.accent, this.artworkColour, this.prefs.more?.customTheme));
    } catch (e) {
      throw new Problem((e as Error).message);
    }
    if (!after) return false;
    // A theme of one's own, picked by hand, takes the place of the one on now, as any other does.
    if (after.theme === 'CUSTOM' && c.type !== 'lookUse' && c.type !== 'lookUndo' && this.prefs.more?.dayAndNight) {
      after.more = { ...after.more, dayAndNight: pickedTheme(readDayAndNight(this.prefs.more.dayAndNight), 'CUSTOM', minuteOfDay(), this.systemDark) };
    }
    this.prefs = after;
    this.savePrefs();
    this.turnTheme();
    this.refreshArtwork();
    return true;
  }

  private emitSettings() {
    const p = this.prefs;
    const settings: Settings = {
      theme: p.theme, themes: p.more?.customTheme ? [...themes, customTheme(p.more.customTheme)] : themes, colours: colours(p.theme, p.accent, this.artworkColour, p.more?.customTheme), accent: p.accent, accents: Object.keys(accents),
      progressBarStyle: p.progressBarStyle, timeDisplay: p.timeDisplay, skipNonMusic: false, youtubeHistory: false,
      lyricsProvider: p.lyricsProvider, discord: false, animations: p.animations, taskbarClock: p.taskbarClock,
      youtube: { status: 'disconnected' }, soundcloud: { status: 'disconnected' }, youtubeChannel: '', soundCloudUsername: '',
      spotifyConnected: false, spotifyConnecting: false, spotifyAccount: '', lastfm: { status: 'disconnected' }, librefm: { status: 'disconnected' },
      listenbrainz: this.listenbrainz, scrobbles: this.scrobbles, connectEnabled: false, desktopYouTube: false, desktopSoundCloud: false,
      version, autoplay: p.autoplay, crossfade: p.crossfade ?? 0, radioMix: p.radioMix ?? 0, voiceDown: p.voiceDown ?? 0, playLinksFromSearch: !!p.playLinksFromSearch,
      progressBarStyles: seekBarStyles.map(([name, title]) => ({ name, title })),
      visualiser: p.visualiser, visualiserStyles: VISUALISER_STYLES.map(({ name, title, description }) => ({ name, title, description })),
      queueColumns: p.queueColumns, allQueueColumns: QUEUE_COLUMNS.map(({ name, title, heading }) => ({ name, title, description: heading })),
      statusBar: p.statusBar, iconSet: p.iconSet, iconSets: ICON_SETS, homePlay: p.homePlay, homePlays: HOME_PLAYS,
      homeLayout: p.homeLayout ?? 'CLASSIC', homeLayouts: HOME_LAYOUTS,
      setupDone: p.setupDone !== false,
      taste: p.taste ?? { artists: [], moods: [] },
      serviceBadgeStyle: p.serviceBadgeStyle, serviceBadgeStyles: SERVICE_BADGE_STYLES,
      appIconStyle: p.appIconStyle ?? 'NEW', appIconStyles: APP_ICON_STYLES,
      settingsButton: p.settingsButton ?? 'home',
      more: moreOf(p.more),
    };
    this.store.part('settings', settings);
  }

  private emitPlayback() {
    const track = this.playback.track;
    // YouTube plays inside YouTube's own player, another site's frame, which nothing on this page can reach.
    const reachable = !(track && isYouTube(track)) && sound.reaches;
    this.playback = {
      ...this.playback,
      volume: this.prefs.volume,
      muted: this.prefs.muted,
      volumeBoostPercent: this.prefs.boostPercent,
      volumeBoostAvailable: reachable,
      boost: reachable && VolumeBoost.isOn(this.prefs.boostPercent),
      format: track && !isYouTube(track) ? describeFormat(this.format) : undefined,
      stopAfterCurrent: this.stopAfter,
      // The page measures its own sound; there is no computer here to ask.
      analysisKind: 'NONE',
      sleep: this.sleepAtEnd ? { kind: 'endOfTrack' } : this.sleepEndsAt ? { kind: 'countdown', remainingMs: Math.max(0, this.sleepEndsAt - Date.now()) } : { kind: 'off' },
      at: Date.now(),
    };
    this.store.part('playback', this.playback);
    this.account?.playing(track, this.playback.status === 'playing', this.playback.positionMs, this.playback.durationMs);
  }

  private emitQueue() {
    const { tracks, currentIndex } = this.queue;
    const radio = this.queue.origin?.startsWith('RADIO:') ? this.queue.origin.slice('RADIO:'.length) : undefined;
    this.queue = { ...this.queue, radio, durationMs: queueDurationMs(tracks), elapsedBeforeMs: queueDurationMs(tracks.slice(0, Math.max(0, currentIndex))) };
    this.store.part('queue', this.queue);
    save('queue', this.queue);
    save('unshuffled', this.unshuffled);
  }

  private likedList(): LocalPlaylist {
    return { id: LIKED, title: 'Liked songs', tracks: this.likes, artworkUrl: this.likes[0]?.artworkUrl };
  }

  private emitLibrary() {
    const pinned = this.prefs.pinnedPlaylists ?? [];
    const played = this.prefs.playedAt ?? {};
    const own = this.playlists.map((p) => (p.smart ? { ...p, tracks: this.smartNow[p.id] ?? [] } : p));
    const library: Library = {
      // Pinned first, then the latest played; the browser's own liked songs always head its playlists.
      playlists: libraryOrder(this.saved, pinned, played, (p) => p.key),
      local: [this.likedList(), ...libraryOrder(own, pinned, played, (p) => `local:${p.id}`)],
      pinned, loading: false, loaded: true, needsSoundCloudUsername: false,
      open: this.open, openLoading: this.openLoading, openError: this.openError, enriching: false,
      artist: this.open ? this.artistShown.get(this.open.key) : undefined,
    };
    this.store.part('library', library);
  }

  private emitLikes() {
    const likes: Likes = { keys: this.likes.map(likeKey), busy: [], soundCloudReady: true, youTubeReady: true, channels: [] };
    this.store.part('likes', likes);
  }

  private emitHome() {
    const sections = this.sections.filter((s) =>
      this.filter === 'youtube_music' ? s.provider !== 'SOUNDCLOUD' : this.filter === 'soundcloud' ? s.provider === 'SOUNDCLOUD' : true);
    const home: Home = { sections, loading: this.homeLoading, recent: this.recent, pinned: this.pinned, error: this.homeError, filter: this.filter };
    this.store.part('home', home);
  }

  private setPlayback(change: Partial<Playback>) {
    this.playback = { ...this.playback, ...change };
    this.emitPlayback();
  }

  private savePrefs() {
    save('prefs', this.prefs);
  }

  /** Moves a playlist up the Library: played just now. The 200 latest are kept. */
  private markPlayed(key: string) {
    const played = Object.entries({ ...this.prefs.playedAt, [key]: Date.now() }).sort((a, b) => b[1] - a[1]).slice(0, 200);
    this.prefs = { ...this.prefs, playedAt: Object.fromEntries(played) };
    this.savePrefs();
    this.emitLibrary();
  }

  // ------------------------------------------------------------ commands

  async send(command: Command): Promise<string | undefined> {
    try {
      await this.handle(command);
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }

  private async handle(c: Command): Promise<void> {
    const track = c.track as Track | undefined;
    switch (c.type) {
      case 'startRoom': return this.together.create(this.playback.track && { track: this.playback.track, positionMs: this.playback.positionMs });
      case 'joinRoom': return this.together.join(String(c.code ?? ''));
      case 'leaveRoom': return this.together.leave();
      case 'roomForEveryone': return this.together.act({ type: 'everyone', on: !!c.on });
      case 'roomParty': return this.together.act({ type: 'party', on: !!c.on });
    }
    if (this.together.inRoom && this.inRoom(c, track)) return;
    if (this.changeMore(c)) return;
    switch (c.type) {
      case 'toggle': return this.toggle();
      case 'seek': return this.seek(Number(c.positionMs));
      case 'next': return this.next();
      case 'previous': return this.previous();
      case 'shuffle': return this.toggleShuffle();
      case 'repeat': return this.cycleRepeat();
      case 'mute': return this.setVolume(this.prefs.volume, !this.prefs.muted);
      case 'volume': return this.setVolume(Number(c.value), Number(c.value) > 0 ? false : this.prefs.muted);
      case 'like': if (track) this.toggleLike(track); return;
      case 'play':
        if ((c.origin === 'HOME' || c.origin === 'SEARCH') && track) return this.playStartingAutoplay(track, (c.list as Track[] | undefined) ?? [track], c.origin);
        return this.playFrom((c.list as Track[] | undefined) ?? (track ? [track] : []), track, c.origin as string | undefined);
      case 'stop': return this.stop();
      case 'stopAfterCurrent': return this.setStopAfter(typeof c.on === 'boolean' ? c.on : !this.stopAfter);
      case 'clearAllButCurrent': return this.clearAllButCurrent();
      case 'boostPercent': return this.setBoost(VolumeBoost.snap(Number(c.percent)));
      case 'boost': return this.setBoost(VolumeBoost.isOn(this.prefs.boostPercent) ? VolumeBoost.OFF_PERCENT : this.prefs.lastBoostPercent);
      case 'visualiser': return this.choose('visualiser', c.name, VISUALISER_STYLES, 'No such visualiser');
      case 'iconSet': return this.choose('iconSet', c.name, ICON_SETS, 'No such icon set');
      case 'homePlay': return this.choose('homePlay', c.name, HOME_PLAYS, 'No such choice');
      case 'homeLayout': return this.choose('homeLayout', c.name, HOME_LAYOUTS, 'No such layout');
      case 'finishSetup':
        this.prefs.setupDone = true;
        this.savePrefs();
        return this.emitSettings();
      case 'tasteMood': case 'tasteArtist': {
        const taste = this.prefs.taste ?? { artists: [], moods: [] };
        if (c.type === 'tasteMood') {
          if (!MOODS.some((m) => m.id === c.mood)) throw new Problem('No such mood');
          const mood = String(c.mood);
          taste.moods = taste.moods.includes(mood) ? taste.moods.filter((m) => m !== mood) : [...taste.moods, mood];
        } else {
          const name = String(c.name ?? '').trim().slice(0, 80);
          if (!name) throw new Problem('No artist');
          const there = taste.artists.some((a) => a.toLowerCase() === name.toLowerCase());
          taste.artists = there ? taste.artists.filter((a) => a.toLowerCase() !== name.toLowerCase()) : [...taste.artists, name].slice(0, 30);
        }
        this.prefs.taste = taste;
        this.savePrefs();
        return this.emitSettings();
      }
      // The setup's last button: done, and a radio from the first artist chosen, or else the first mood.
      case 'firstMix': {
        this.prefs.setupDone = true;
        this.savePrefs();
        this.emitSettings();
        const taste = this.prefs.taste;
        const artist = taste?.artists[0];
        const mood = MOODS.find((m) => m.id === taste?.moods[0]);
        if (artist) return this.radioFrom('Your first mix', undefined, () => this.radioFromSearch(artist, false));
        if (mood) return this.radioFrom('Your first mix', undefined, () => this.radioFromSearch(mood.search, true));
        return;
      }
      case 'serviceBadgeStyle': return this.choose('serviceBadgeStyle', c.name, SERVICE_BADGE_STYLES, 'No such badges');
      case 'appIconStyle': return this.choose('appIconStyle', c.name, APP_ICON_STYLES, 'No such icon');
      case 'statusBar': this.prefs.statusBar = !!c.on; this.savePrefs(); return this.emitSettings();
      case 'queueColumns':
        if (!Array.isArray(c.columns)) throw new Problem('No such columns');
        this.prefs.queueColumns = normalisedColumns((c.columns as unknown[]).map(String));
        this.savePrefs();
        return this.emitSettings();
      // The page says when it shows a visualiser fed by a computer's player; here the page measures its own.
      case 'analysis': return;
      case 'playPlaylist': return this.playPlaylist(String(c.key), c.startAt as string | undefined, !!c.shuffle);
      case 'playLocal': {
        const list = this.local(String(c.id));
        if (!list?.tracks.length) throw new Problem('Nothing in it yet');
        this.markPlayed(`local:${list.id}`);
        return this.playFrom(c.shuffle ? shuffled(list.tracks) : list.tracks, list.tracks.find((t) => t.key === c.startAt), `LOCAL:${list.id}`);
      }
      case 'jump': return this.playIndex(Number(c.index));
      case 'openPlaylist': return this.openPlaylist(String(c.key));
      case 'openArtist': return this.openArtist(String(c.provider) as Track['provider'], String(c.name ?? ''), String(c.id ?? ''), String(c.sourceUrl ?? ''));
      case 'playLinksFromSearch':
        this.prefs = { ...this.prefs, playLinksFromSearch: !!c.on };
        save('prefs', this.prefs);
        return this.emitSettings();
      case 'openLocal': {
        const smart = this.playlists.find((p) => p.id === c.id)?.smart;
        if (smart) this.smartNow[String(c.id)] = this.chooseSmart(smart);
        return this.emitLibrary();
      }
      case 'refreshLibrary': return this.emitLibrary();
      case 'togglePin': {
        const key = String(c.key ?? '');
        const pins = this.prefs.pinnedPlaylists ?? [];
        this.prefs = { ...this.prefs, pinnedPlaylists: pins.includes(key) ? pins.filter((k) => k !== key) : [...pins, key] };
        this.savePrefs();
        return this.emitLibrary();
      }
      case 'createSmart': {
        const title = String(c.title ?? '').trim();
        if (!title) throw new Problem('A playlist needs a name');
        const made: LocalPlaylist = { id: `p${Date.now().toString(36)}`, title, tracks: [], smart: c.rules as SmartRules };
        this.playlists = [...this.playlists, made];
        this.smartNow[made.id] = this.chooseSmart(made.smart!);
        this.savePlaylists();
        return go(`/local/${made.id}`);
      }
      case 'setSmartRules': {
        const id = String(c.localId);
        this.editLocal(id, (p) => ({ ...p, smart: c.rules as SmartRules }));
        this.smartNow[id] = this.chooseSmart(c.rules as SmartRules);
        return this.emitLibrary();
      }
      case 'search': return this.runSearch(String(c.query ?? ''));
      case 'openTikTok': return this.openTikTok(String(c.link ?? ''));
      case 'clearTikTok': this.tikTokId++; return this.store.part('tikTok', { at: 'idle' });
      case 'keepTikTokSound': throw new Problem('A sound nobody knows is kept by Noctorium on your computer or phone');
      case 'searchKind':
        this.search = { ...this.search, kind: c.kind === 'PLAYLISTS' || c.kind === 'LYRICS' || c.kind === 'USERS' ? c.kind : 'MUSIC' };
        return this.runSearch(this.search.query, true);
      case 'searchMode':
        this.search = { ...this.search, mode: c.mode as Search['mode'] };
        save('searchMode', this.search.mode);
        // A bang in the box still says where this search goes; the page's choice is for the next one.
        if (this.search.searchBang) return this.store.part('search', this.search);
        return this.runSearch(this.search.query, true);
      case 'filter':
        this.filter = String(c.filter);
        save('homeFilter', this.filter);
        return this.emitHome();
      case 'refreshHome': return this.loadHome();
      case 'openLink': return this.openLink(String(c.text ?? ''));
      case 'playNext': if (track) this.insert([track], true); return;
      case 'addToQueue': if (track) this.insert([track], false); return;
      case 'radio': if (track) return this.startRadio(track); return;
      case 'artistRadio': return this.radioFrom(`${String(c.name)} radio`, undefined, () => this.radioFromSearch(String(c.name), false));
      case 'moodRadio': {
        const mood = MOODS.find((m) => m.id === c.mood);
        if (!mood) throw new Problem('No such mood');
        return this.radioFrom(`${mood.label} radio`, undefined, () => this.radioFromSearch(mood.search, true));
      }
      case 'notForRadio': if (track) return this.notForRadio(track); return;
      case 'voiceDown': this.prefs.voiceDown = Math.max(0, Math.min(100, Math.round(Number(c.percent) || 0))); this.savePrefs(); audio.command({ command: 'voiceDown', generation: this.generation, percent: this.prefs.voiceDown }); return this.emitSettings();
      case 'radioMix': this.prefs.radioMix = Math.max(0, Math.min(100, Number(c.percent) || 0)); this.savePrefs(); return this.emitSettings();
      case 'addToPlaylist': return this.addToPlaylist(c, track);
      case 'createPlaylist': {
        const title = String(c.title ?? '').trim();
        if (!title) throw new Problem('A playlist needs a name');
        const made: LocalPlaylist = { id: `p${Date.now().toString(36)}`, title, tracks: track ? [track] : [], artworkUrl: track?.artworkUrl };
        this.playlists = [...this.playlists, made];
        this.savePlaylists();
        return;
      }
      case 'removeFromPlaylist': {
        if (!c.localId) throw new Problem('That playlist can only be changed where it lives');
        if (c.localId === LIKED && track) return this.toggleLike(track);
        this.ruled(c.localId);
        this.editLocal(String(c.localId), (p) => ({ ...p, tracks: p.tracks.filter((t) => t.key !== track?.key) }));
        return;
      }
      case 'movePlaylistTrack': {
        if (!c.localId) throw new Problem('That playlist can only be changed where it lives');
        const from = Number(c.from), to = Number(c.to);
        if (c.localId === LIKED) {
          this.likes = move(this.likes, from, to);
          save('likes', this.likes);
          return this.emitLibrary();
        }
        this.ruled(c.localId);
        this.editLocal(String(c.localId), (p) => ({ ...p, tracks: move(p.tracks, from, to) }));
        return;
      }
      case 'renamePlaylist': {
        const title = String(c.title ?? '').trim();
        if (!c.localId || c.localId === LIKED) throw new Problem('That one keeps its name');
        if (title) this.editLocal(String(c.localId), (p) => ({ ...p, title }));
        return;
      }
      case 'deletePlaylist': {
        if (c.key) return this.unsave(String(c.key));
        if (!c.localId || c.localId === LIKED) throw new Problem('That one cannot be deleted');
        this.playlists = this.playlists.filter((p) => p.id !== c.localId);
        this.savePlaylists();
        return;
      }
      case 'savePlaylist': {
        const playlist = (c.playlist as Playlist | undefined) ?? this.open;
        if (!playlist) return;
        const { tracks: _, ...listing } = playlist;
        this.saved = [listing, ...this.saved.filter((p) => p.key !== listing.key)];
        save('saved', this.saved);
        this.store.notice(`Saved “${listing.title}” to your library`, 'good');
        return this.emitLibrary();
      }
      case 'unsavePlaylist': return this.unsave(String(c.key));
      case 'moveQueue': return this.moveQueue(Number(c.from), Number(c.to));
      case 'removeQueue': return this.removeQueue(Number(c.index));
      case 'clearQueue': return this.clearQueue();
      case 'pin': {
        if (!track) return;
        const pinned = this.pinned.some((t) => t.key === track.key);
        this.pinned = pinned ? this.pinned.filter((t) => t.key !== track.key) : [track, ...this.pinned].slice(0, 30);
        save('pinned', this.pinned);
        this.store.notice(pinned ? 'Taken off Home' : 'Pinned to Home', 'good');
        return this.emitHome();
      }
      case 'lyrics': if (track) return this.loadLyrics(track, !!c.force); return;
      case 'lyricsProvider': {
        this.prefs.lyricsProvider = (c.provider as string | null) ?? undefined;
        this.savePrefs();
        this.emitSettings();
        if (this.lyrics.sources.length) {
          this.lyrics = { ...this.lyrics, selected: choose(this.lyrics.sources, this.prefs.lyricsProvider) };
          this.store.part('lyrics', this.lyrics);
        }
        return;
      }
      case 'sleep': return this.setSleep(c);
      case 'systemDark': this.systemDark = !!c.on; return this.turnTheme();
      case 'theme':
        if (!themes.some((t) => t.name === c.name) && !(c.name === 'CUSTOM' && this.prefs.more?.customTheme)) throw new Problem('No such theme');
        this.prefs.theme = String(c.name);
        this.prefs.more = { ...this.prefs.more, dayAndNight: pickedTheme(readDayAndNight(this.prefs.more?.dayAndNight), this.prefs.theme, minuteOfDay(), this.systemDark) };
        this.savePrefs();
        return this.refreshArtwork();
      case 'accent':
        if (!(String(c.name) in accents)) throw new Problem('No such accent');
        this.prefs.accent = String(c.name);
        this.savePrefs();
        return this.refreshArtwork();
      case 'seekBar':
        if (!seekBarStyles.some(([name]) => name === c.name)) throw new Problem('No such seek bar');
        this.prefs.progressBarStyle = String(c.name);
        this.savePrefs();
        return this.emitSettings();
      case 'timeDisplay': this.prefs.timeDisplay = String(c.name); this.savePrefs(); return this.emitSettings();
      case 'animations': this.prefs.animations = !!c.on; this.savePrefs(); return this.emitSettings();
      case 'taskbarClock': this.prefs.taskbarClock = !!c.on; this.savePrefs(); return this.emitSettings();
      case 'autoplay': this.prefs.autoplay = !!c.on; this.savePrefs(); return this.emitSettings();
      case 'crossfade': this.prefs.crossfade = Math.max(0, Math.min(CROSSFADE_MAX_SECONDS, Number(c.seconds) || 0)); this.savePrefs(); return this.emitSettings();
      case 'listenbrainz': return this.connectListenBrainz(String(c.token ?? ''));
      case 'noctoriumBrowserSignIn': return this.account.signIn();
      case 'noctoriumBrowserSignInCancel': return this.account.cancel();
      case 'noctoriumProfile': return this.account.profile(c);
      case 'peopleSearch': return this.account.people.search(String(c.query ?? ''));
      case 'peopleList': return this.account.people.show(String(c.list));
      case 'personOpen': return this.account.people.open(String(c.username));
      case 'personClose': return this.account.people.close();
      case 'personFollow': return this.account.people.follow(String(c.username));
      case 'personRemove': return this.account.people.remove(String(c.username));
      case 'noctoriumAvatar': return this.account.avatar(String(c.jpegBase64 ?? ''));
      case 'noctoriumTelegramCode': return this.account.telegramCode();
      case 'settingsButton': this.prefs.settingsButton = c.placement === 'toolbar' ? 'toolbar' : 'home'; this.savePrefs(); return this.emitSettings();
      case 'signOut':
        if (c.service === 'noctorium') {
          this.together.leave();
          return this.account.signOut();
        }
        if (c.service !== 'listenbrainz') throw new Problem('There is nothing to sign out of here');
        this.prefs.listenbrainzToken = undefined;
        this.prefs.listenbrainzUser = undefined;
        this.listenbrainz = { status: 'disconnected' };
        this.savePrefs();
        return this.emitSettings();
      case 'importLibrary': return this.importLibrary(c.data);
      case 'forgetEverything':
        forget();
        location.reload();
        return;
      case 'follow':
        throw new Problem('Following an artist needs your YouTube Music account: Noctorium on your computer or phone has it');
      default:
        throw new Problem('That needs Noctorium on your computer — this player keeps everything in the browser');
    }
  }

  /** What a command is in a room, whose queue and playing are everyone's; false for what is the same in one. */
  private inRoom(c: Command, track?: Track): boolean {
    const room = this.together;
    const item = (index: unknown, type: string, more = {}) => {
      const found = room.item(Number(index));
      if (found) room.control({ type, item: found, ...more });
    };
    switch (c.type) {
      case 'toggle': room.toggle(); return true;
      case 'seek': room.control({ type: 'seek', positionMs: Math.round(Number(c.positionMs)) }); return true;
      case 'next': room.control({ type: 'next' }); return true;
      case 'previous': room.control({ type: 'previous' }); return true;
      case 'stop': room.control({ type: 'pause' }); room.control({ type: 'seek', positionMs: 0 }); return true;
      case 'jump': item(c.index, 'jump'); return true;
      case 'moveQueue': item(c.from, 'move', { to: Number(c.to) }); return true;
      case 'removeQueue': item(c.index, 'remove'); return true;
      // A song chosen in a room is the room's next, and now for whoever has the controls.
      case 'play': {
        const chosen = track ?? (c.list as Track[] | undefined)?.[0];
        if (chosen) room.add(chosen, { now: true });
        return true;
      }
      case 'playNext': if (track) room.add(track, { next: true }); return true;
      case 'addToQueue': if (track) room.add(track, {}); return true;
      case 'shuffle': case 'repeat': case 'clearQueue': case 'clearAllButCurrent': case 'stopAfterCurrent': case 'playPlaylist': case 'playLocal': case 'radio':
      case 'artistRadio': case 'moodRadio': case 'notForRadio':
        throw new Problem('That is for your own queue. Leave the room to use it.');
      default: return false;
    }
  }

  private choose(pref: 'visualiser' | 'iconSet' | 'homePlay' | 'homeLayout' | 'serviceBadgeStyle' | 'appIconStyle', name: unknown, choices: { name: string }[], refusal: string) {
    if (!choices.some((choice) => choice.name === name)) throw new Problem(refusal);
    this.prefs[pref] = String(name);
    this.savePrefs();
    this.emitSettings();
  }

  /** The booster's level, and where its button goes back to when it is switched on again. */
  private setBoost(percent: number) {
    this.prefs.boostPercent = percent;
    if (VolumeBoost.isOn(percent)) this.prefs.lastBoostPercent = percent;
    this.savePrefs();
    audio.command({ command: 'boost', generation: this.generation, percent });
    this.emitPlayback();
  }

  // ------------------------------------------------------------ the queue and the player

  /**
   * A song picked on Home -- a shelf, Pinned, Played lately -- or from a search's results, played as Base's
   * playFromHome and playFromSearch play it: the song alone, and then what the hosted player's autoplay finds after
   * it, its service's radio, as a radio started from it would; or, the old way, with the songs around it after it.
   * With autoplay off there is no radio to follow it, and one song and then silence would read as broken, so the
   * songs around it follow it then.
   */
  private playStartingAutoplay(track: Track, around: Track[], origin: 'HOME' | 'SEARCH') {
    if (this.prefs.homePlay === 'SHELF' || !this.prefs.autoplay) return this.playFrom(around, track, origin);
    return this.playFrom([track], track, origin);
  }

  /**
   * Stop, as Base's AppState.stop(): playing or paused, the song pauses and goes back to its start, and Play
   * starts it from the top; still being looked for, the looking stops; stopped already, the next Play starts the
   * song from the top rather than where it stopped. The queue stays as it is.
   */
  private stop() {
    const status = this.playback.status;
    if (status === 'playing' || status === 'paused') {
      this.sink().command({ command: 'pause', generation: this.generation });
      this.sink().command({ command: 'seek', generation: this.generation, positionMs: 0 });
      this.setPlayback({ status: 'paused', positionMs: 0 });
    } else if (status === 'resolving') {
      this.sink().command({ command: 'stop', generation: this.generation });
      this.generation++;
      this.setPlayback({ status: 'idle', positionMs: 0 });
    } else {
      this.setPlayback({ status: status === 'error' ? 'idle' : status, positionMs: 0, error: undefined });
    }
    this.persistPosition();
  }

  /** Stop after this song. A looping song would never end, so the loop is lifted while it is set. */
  private setStopAfter(on: boolean) {
    this.stopAfter = on;
    this.sink().command({ command: 'loop', generation: this.generation, loop: this.queue.repeat === 'one' && !on });
    this.emitPlayback();
  }

  /**
   * Base's clearAllButCurrent: the queue becomes the playing song alone -- what played before it and what was to
   * come both go -- and it plays on; autoplay carries on after it as after any last song. Nothing without a song.
   */
  private clearAllButCurrent() {
    const current = this.queue.tracks[this.queue.currentIndex];
    if (!current) return;
    this.queue = { ...this.queue, tracks: [current], currentIndex: 0 };
    this.unshuffled = this.unshuffled ? [current] : undefined;
    this.emitQueue();
    this.store.notice('Everything but this song is out of the queue', 'good');
  }

  private async playFrom(list: Track[], start?: Track, origin?: string) {
    if (!list.length) return;
    let index = Math.max(0, start ? list.findIndex((t) => t.key === start.key) : 0);
    let tracks = list.slice();
    if (this.queue.shuffle) {
      this.unshuffled = list.slice();
      const first = tracks[index];
      tracks = [first, ...shuffled(tracks.filter((_, i) => i !== index))];
      index = 0;
    } else this.unshuffled = undefined;
    this.queue = { ...this.queue, tracks, currentIndex: index, origin };
    return this.playIndex(index);
  }

  private async playIndex(index: number, startMs = 0) {
    const track = this.queue.tracks[index];
    if (!track) return;
    this.queue = { ...this.queue, currentIndex: index };
    this.emitQueue();
    const generation = ++this.generation;
    this.pendingSeek = startMs > 0 ? startMs : undefined;
    this.listen = { generation, startedAt: Math.floor(Date.now() / 1000), heardMs: 0, lastAt: 0, nowPlaying: false, sent: false, counted: false };
    this.format = {};
    this.setPlayback({ status: 'resolving', track, error: undefined, positionMs: startMs, durationMs: track.durationMs ?? 0 });
    this.remember(track);
    if (wantsArtwork(this.prefs.theme, this.prefs.accent)) this.refreshArtwork();
    const loop = this.looping();
    const { volume, muted } = this.prefs;

    if (isYouTube(track)) {
      audio.command({ command: 'stop', generation });
      youtube.command({ command: 'load', generation, videoId: track.id, title: track.title, startMs, volume, muted, loop });
    } else if (track.provider === 'SOUNDCLOUD') {
      youtube.command({ command: 'stop', generation });
      this.recoveries = 0;
      return this.loadSoundCloud(track, generation);
    } else {
      this.failed('This one plays only in Noctorium on your computer or phone');
    }
  }

  private async loadSoundCloud(track: Track, generation: number) {
    let stream;
    try {
      stream = await this.stream(track);
    } catch (error) {
      if (generation !== this.generation) return;
      const why = error instanceof Error ? error.message : 'SoundCloud would not play this';
      // SoundCloud refusing the song -- locked, Go+ only, not offered here, gone -- is not the end of it: the same
      // song from YouTube Music plays instead, said so. A failure to reach anything at all would fail there too.
      if (!/could not be reached|took too long|online/i.test(why) && await this.playElsewhere(track, why, generation)) return;
      if (generation === this.generation) this.failed(why);
      return;
    }
    if (generation !== this.generation) return;
    const { volume, muted, boostPercent } = this.prefs;
    // SoundCloud says what it sends; hls.js may say more once it has read the stream.
    this.format = { codec: stream.mime };
    this.emitPlayback();
    audio.command({ command: 'load', generation, url: stream.url, hls: stream.hls, volume, muted, loop: this.looping(), boostPercent, voiceDownPercent: this.prefs.voiceDown ?? 0, crossfadeMs: (this.prefs.crossfade ?? 0) * 1000 });
  }

  /**
   * The same song as [track] from YouTube Music, played in its place: the closest-titled result by the same artist,
   * within fifteen seconds of its length when both are known. False when there is none.
   */
  private async playElsewhere(track: Track, why: string, generation: number): Promise<boolean> {
    const plain = (text: string) => text.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const title = plain(track.title.includes(' - ') ? track.title.split(' - ').slice(1).join(' - ') : track.title);
    const artist = plain(track.artists[0]?.name ?? '');
    let found: Track[] = [];
    try {
      found = (await ask<{ tracks: Track[] }>('search', { q: `${track.artists[0]?.name ?? ''} ${track.title}`.trim(), mode: 'YOUTUBE_MUSIC' })).tracks;
    } catch {
      return false;
    }
    if (generation !== this.generation || !title) return false;
    const match = found.find((candidate) => {
      const theirs = plain(candidate.title);
      const sameSong = theirs === title || theirs.includes(title) || title.includes(theirs);
      const sameArtist = !artist || plain(candidate.artistLine).includes(artist) || artist.includes(plain(candidate.artistLine));
      const sameLength = !track.durationMs || !candidate.durationMs || Math.abs(track.durationMs - candidate.durationMs) < 15_000;
      return isYouTube(candidate) && sameSong && sameArtist && sameLength;
    });
    if (!match) return false;
    const index = this.queue.currentIndex;
    const tracks = [...this.queue.tracks];
    tracks[index] = { ...match, title: track.title, artworkUrl: track.artworkUrl ?? match.artworkUrl };
    this.queue = { ...this.queue, tracks };
    this.emitQueue();
    this.store.notice(`${why} Playing it from YouTube Music instead.`);
    await this.playIndex(index, this.pendingSeek ?? 0);
    return true;
  }

  /** Whether the song goes round: repeat one, unless the music is to stop after it. */
  private looping() {
    return this.queue.repeat === 'one' && !this.stopAfter;
  }

  /**
   * SoundCloud's addresses expire -- a plain MP3's after about ten minutes -- so one that stops working mid-track
   * is asked for again and the track carries on from where it was, rather than the queue skipping it.
   */
  private recoveries = 0;

  private recover(): boolean {
    const track = this.playback.track;
    if (track?.provider !== 'SOUNDCLOUD' || this.recoveries >= 2) return false;
    this.recoveries++;
    this.streams.delete(track.id);
    this.pendingSeek = this.playback.positionMs > 1000 ? this.playback.positionMs : undefined;
    this.loadSoundCloud(track, this.generation);
    return true;
  }

  private async stream(track: Track) {
    const cached = this.streams.get(track.id);
    if (cached && Date.now() - cached.at < 5 * 60_000) return cached;
    // A song from another Noctorium, in a room, may be known there by its address and not by SoundCloud's number.
    const id = /^\d+$/.test(track.id) ? track.id : (await ask<{ track?: Track }>('link', { url: track.sourceUrl })).track?.id ?? track.id;
    const found = await ask<{ url: string; hls: boolean; mime?: string }>('stream', { id });
    const entry = { ...found, at: Date.now() };
    this.streams.set(track.id, entry);
    return entry;
  }

  /**
   * SoundCloud takes a moment to say where a track is, so the next one is asked as this one starts; and the last
   * song's radio is asked for while it plays, so autoplay -- after a song picked on Home, say -- carries on at once.
   */
  private prefetchNext() {
    const next = this.queue.tracks[this.queue.currentIndex + 1];
    if (next?.provider === 'SOUNDCLOUD') this.stream(next).catch(() => undefined);
    const current = this.queue.tracks[this.queue.currentIndex];
    if (!this.together.inRoom && !next && current && this.prefs.autoplay && this.queue.repeat === 'off') this.radioAfter(current).catch(() => undefined);
  }

  private failed(message: string) {
    this.setPlayback({ status: 'error', error: message });
    this.store.notice(message, 'bad');
    // In a room the others may be hearing it.
    if (this.together.inRoom) return;
    // One track that will not play should not stop the whole queue.
    const generation = this.generation;
    if (this.queue.currentIndex < this.queue.tracks.length - 1) {
      window.setTimeout(() => { if (generation === this.generation) this.next(); }, 2500);
    }
  }

  private sink() {
    return this.playback.track && isYouTube(this.playback.track) ? youtube : audio;
  }

  private toggle() {
    const status = this.playback.status;
    if (status === 'playing') {
      this.sink().command({ command: 'pause', generation: this.generation });
      this.setPlayback({ status: 'paused' });
    } else if (status === 'paused') {
      this.sink().command({ command: 'play', generation: this.generation });
    } else if (status === 'resolving') {
      // Still finding it; pressing again is not a reason to start over.
    } else if (this.queue.tracks.length) {
      const index = Math.max(0, this.queue.currentIndex);
      return this.playIndex(index, status === 'idle' && this.playback.track === this.queue.tracks[index] ? this.playback.positionMs : 0);
    }
  }

  private seek(positionMs: number) {
    if (!Number.isFinite(positionMs) || !this.playback.track) return;
    if (this.playback.status === 'idle' || this.playback.status === 'error') {
      this.setPlayback({ positionMs });
      return;
    }
    this.sink().command({ command: 'seek', generation: this.generation, positionMs });
    this.setPlayback({ positionMs });
  }

  /**
   * Whether the next song should start now, the crossfade's length before this one ends, so the two overlap: as
   * Base's Crossfade.startNextNow. Only for the page's own audio, only with a song after this one, never on repeat-one,
   * in a room, or with stop-after-this-song or a sleep timer waiting for the end.
   */
  private crossfadedFrom = -1;

  private crossfadeNow(positionMs: number, durationMs: number | undefined): boolean {
    const fadeMs = (this.prefs.crossfade ?? 0) * 1000;
    const hasNext = this.queue.currentIndex + 1 < this.queue.tracks.length || (this.queue.repeat === 'all' && this.queue.tracks.length > 1);
    return startNextNow({
      fadeMs, positionMs, durationMs: durationMs ?? 0, playing: this.playback.status === 'playing', hasNext,
      repeatOne: this.queue.repeat === 'one', inAlbum: /^ALBUM/i.test(this.queue.origin ?? ''),
    })
      && this.sink() === audio && !this.together.inRoom && !this.stopAfter && !this.sleepAtEnd;
  }

  private async next() {
    const index = this.queue.currentIndex + 1;
    if (index < this.queue.tracks.length) return this.playIndex(index);
    if (this.queue.repeat === 'all' && this.queue.tracks.length) return this.playIndex(0);
    const last = this.queue.tracks[this.queue.currentIndex];
    if (this.prefs.autoplay && last) {
      // The queue ran out: carry on with what the service would play after the last song.
      try {
        const tracks = await this.radioAfter(last);
        const seen = new Set(this.queue.tracks.map((t) => t.key));
        const more = tracks.filter((t) => !seen.has(t.key)).slice(0, 25);
        if (more.length) {
          this.queue = { ...this.queue, tracks: [...this.queue.tracks, ...more] };
          return this.playIndex(index);
        }
      } catch {
        // No radio: the music stops as it would have anyway.
      }
    }
    this.stopAtEnd();
  }

  /** The radio after [last], asked for once: while it plays (see prefetchNext), or now. */
  private radioAfter(last: Track): Promise<Track[]> {
    if (this.radio?.key !== last.key) {
      const tracks = ask<{ tracks: Track[] }>('radio', { key: `${last.provider}:${last.id}` }).then((r) => r.tracks);
      this.radio = { key: last.key, tracks };
      // A radio that failed is asked again next time, rather than remembered as none.
      tracks.catch(() => { if (this.radio?.tracks === tracks) this.radio = undefined; });
    }
    return this.radio.tracks;
  }

  private stopAtEnd() {
    this.sink().command({ command: 'stop', generation: this.generation });
    this.generation++;
    this.setPlayback({ status: 'idle', positionMs: 0 });
  }

  /**
   * Five seconds or more into a song, back to its start; sooner, the song before; with none before, the start
   * whatever the time -- Base's AppState.previous and its PREVIOUS_RESTARTS_AFTER_MS, so every player agrees.
   */
  private previous() {
    const position = this.playback.positionMs;
    if (position >= PREVIOUS_RESTARTS_AFTER_MS || this.queue.currentIndex <= 0) return this.seek(0);
    return this.playIndex(this.queue.currentIndex - 1);
  }

  private toggleShuffle() {
    const { tracks, currentIndex } = this.queue;
    const current = tracks[currentIndex];
    if (!this.queue.shuffle) {
      this.unshuffled = tracks.slice();
      const rest = shuffled(tracks.filter((_, i) => i !== currentIndex));
      this.queue = { ...this.queue, shuffle: true, tracks: current ? [current, ...rest] : rest, currentIndex: current ? 0 : -1 };
    } else {
      const before = this.unshuffled ?? tracks;
      const now = new Set(tracks.map((t) => t.key));
      const was = new Set(before.map((t) => t.key));
      const restored = [...before.filter((t) => now.has(t.key)), ...tracks.filter((t) => !was.has(t.key))];
      this.unshuffled = undefined;
      this.queue = { ...this.queue, shuffle: false, tracks: restored, currentIndex: current ? restored.findIndex((t) => t.key === current.key) : -1 };
    }
    this.emitQueue();
    this.prefetchNext();
  }

  private cycleRepeat() {
    const repeat = this.queue.repeat === 'off' ? 'all' : this.queue.repeat === 'all' ? 'one' : 'off';
    this.queue = { ...this.queue, repeat };
    this.emitQueue();
    this.sink().command({ command: 'loop', generation: this.generation, loop: this.looping() });
  }

  private setVolume(volume: number, muted: boolean) {
    this.prefs.volume = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : this.prefs.volume));
    this.prefs.muted = muted;
    this.savePrefs();
    for (const sink of [audio, youtube]) {
      sink.command({ command: 'volume', generation: this.generation, volume: this.prefs.volume });
      sink.command({ command: 'mute', generation: this.generation, muted });
    }
    this.emitPlayback();
  }

  private insert(tracks: Track[], next: boolean) {
    const wasEmpty = !this.queue.tracks.length;
    const at = next ? this.queue.currentIndex + 1 : this.queue.tracks.length;
    const list = this.queue.tracks.slice();
    list.splice(at, 0, ...tracks);
    this.queue = { ...this.queue, tracks: list, currentIndex: wasEmpty ? 0 : this.queue.currentIndex };
    if (this.unshuffled) this.unshuffled = [...this.unshuffled, ...tracks];
    this.emitQueue();
    if (wasEmpty) return this.playIndex(0);
    this.store.notice(next ? 'Plays next' : 'Added to the queue', 'good');
    if (next) this.prefetchNext();
  }

  private moveQueue(from: number, to: number) {
    const current = this.queue.tracks[this.queue.currentIndex];
    const tracks = move(this.queue.tracks, from, to);
    let currentIndex = this.queue.currentIndex;
    if (from === currentIndex) currentIndex = to;
    else if (from < currentIndex && to >= currentIndex) currentIndex--;
    else if (from > currentIndex && to <= currentIndex) currentIndex++;
    this.queue = { ...this.queue, tracks, currentIndex: current ? currentIndex : -1 };
    this.emitQueue();
  }

  private removeQueue(index: number) {
    if (index < 0 || index >= this.queue.tracks.length) return;
    const tracks = this.queue.tracks.filter((_, i) => i !== index);
    const current = this.queue.currentIndex;
    this.queue = { ...this.queue, tracks, currentIndex: index < current ? current - 1 : current };
    this.emitQueue();
    if (index === current) {
      if (index < tracks.length && this.playback.status !== 'idle') return this.playIndex(index);
      if (!tracks.length) return this.clearQueue();
    }
  }

  private clearQueue() {
    audio.command({ command: 'stop', generation: this.generation });
    youtube.command({ command: 'stop', generation: this.generation });
    this.generation++;
    this.unshuffled = undefined;
    this.queue = { ...this.queue, tracks: [], currentIndex: -1 };
    this.emitQueue();
    this.setPlayback({ status: 'idle', track: undefined, positionMs: 0, durationMs: 0, error: undefined });
  }

  /** Songs thumbed down in the radio playing: kept out of it until another starts. */
  private radioOut = new Set<string>();

  private startRadio(track: Track) {
    return this.radioFrom(`${track.title} radio`, track, async () => (await ask<{ tracks: Track[] }>('radio', { key: `${track.provider}:${track.id}` })).tracks);
  }

  /** YouTube Music's radio from the first song found for [query]; from one of the first five when [pick] is. */
  private async radioFromSearch(query: string, pick: boolean) {
    const found = (await ask<{ tracks: Track[] }>('search', { q: query, mode: 'YOUTUBE_MUSIC' })).tracks.slice(0, pick ? 5 : 1);
    const seed = found[Math.floor(Math.random() * found.length)];
    if (!seed) return [];
    return [seed, ...(await ask<{ tracks: Track[] }>('radio', { key: `${seed.provider}:${seed.id}` })).tracks];
  }

  /** The listener's own songs, for a radio's familiar share: liked first, then the most played, then the playlists'. */
  private familiar(): Track[] {
    const heard = Object.values(this.played).sort((a, b) => b.at.length - a.at.length).map((s) => s.track);
    return [...this.likes, ...heard, ...this.playlists.filter((p) => !p.smart).flatMap((p) => p.tracks)];
  }

  private async radioFrom(name: string, seed: Track | undefined, find: () => Promise<Track[]>) {
    this.radioOut.clear();
    this.store.notice(`Starting ${name}…`);
    const found = await find().catch(() => [] as Track[]);
    const list = [...(seed ? [seed] : []), ...mixRadio(found.filter((t) => t.key !== seed?.key), this.familiar(), this.prefs.radioMix ?? 0)];
    if (!list.length) throw new Problem(`Nothing came back for ${name}`);
    this.queue = { ...this.queue, shuffle: false };
    return this.playFrom(list, list[0], `RADIO:${name}`);
  }

  /** Thumbs down in a radio: skipped if playing, taken out of what is to come, and kept out. */
  private notForRadio(track: Track) {
    this.radioOut.add(track.key);
    const { tracks, currentIndex } = this.queue;
    const playing = tracks[currentIndex]?.key === track.key;
    this.queue = { ...this.queue, tracks: tracks.filter((t, i) => i <= currentIndex || t.key !== track.key) };
    this.emitQueue();
    if (playing) return this.next();
  }

  // ------------------------------------------------------------ what the audio does

  report(event: Record<string, any>) {
    if (event.generation !== this.generation) return;
    const positionMs = Number.isFinite(event.positionMs) ? event.positionMs : this.playback.positionMs;
    if (Number.isFinite(event.positionMs)) this.positionSaid = Date.now();
    const durationMs = Number.isFinite(event.durationMs) && event.durationMs > 0 ? event.durationMs : this.playback.durationMs;
    switch (event.event) {
      case 'playing':
        if (this.pendingSeek != null) {
          const at = this.pendingSeek;
          this.pendingSeek = undefined;
          this.sink().command({ command: 'seek', generation: this.generation, positionMs: at });
        }
        this.setPlayback({ status: 'playing', positionMs, durationMs, error: undefined });
        this.heard(positionMs, true);
        this.prefetchNext();
        break;
      case 'paused':
        this.setPlayback({ status: 'paused', positionMs, durationMs });
        this.persistPosition();
        break;
      case 'time':
        this.heard(positionMs, this.playback.status === 'playing');
        this.setPlayback({ positionMs, durationMs });
        if (Date.now() - this.savePosition > 5000) this.persistPosition();
        // Once for each song: the next takes a moment to find, and the song before goes on saying its time meanwhile.
        if (this.crossfadedFrom !== this.generation && this.crossfadeNow(positionMs, durationMs)) {
          this.crossfadedFrom = this.generation;
          this.submitListen(false);
          this.next();
        }
        break;
      case 'looped':
        this.submitListen(true);
        this.listen = { ...this.listen, startedAt: Math.floor(Date.now() / 1000), heardMs: 0, sent: false, counted: false };
        break;
      case 'ended':
        this.submitListen(false);
        if (this.together.inRoom) {
          this.setPlayback({ status: 'idle', positionMs: durationMs });
          return this.together.ended();
        }
        if (this.stopAfter) return this.stoppedAfter();
        if (this.sleepAtEnd) {
          this.sleepAtEnd = false;
          this.setPlayback({ status: 'paused', positionMs: durationMs });
          this.store.notice('Sleep well');
          return;
        }
        this.next();
        break;
      case 'format':
        this.format = { ...this.format, ...Object.fromEntries(['codec', 'channels', 'bitsPerSecond'].filter((k) => event[k] != null).map((k) => [k, event[k]])) };
        this.emitPlayback();
        break;
      case 'error':
        if (!this.recover()) this.failed(event.message ?? 'It stopped playing');
        break;
    }
  }

  /**
   * The song ended with stop-after-this-song set, as Base does it: nothing plays -- not the next, not autoplay,
   * not this one again -- and the queue moves on to what would have played next, so Play carries on from there.
   * Repeating one, that is the same song; at the end of a repeating queue, its first; at the end of any other,
   * it stays. A sleep timer set for the end of the song is used up too. Then it clears itself.
   */
  private stoppedAfter() {
    this.stopAfter = false;
    this.sleepAtEnd = false;
    const { tracks, currentIndex, repeat } = this.queue;
    const index = repeat === 'one' ? currentIndex
      : currentIndex + 1 < tracks.length ? currentIndex + 1
        : repeat === 'all' && tracks.length ? 0 : currentIndex;
    this.sink().command({ command: 'stop', generation: this.generation });
    this.generation++;
    this.queue = { ...this.queue, currentIndex: index };
    this.emitQueue();
    const track = tracks[index];
    this.setPlayback({ status: 'idle', track, positionMs: 0, durationMs: track?.durationMs ?? 0, error: undefined });
    this.persistPosition();
    this.store.notice('Stopped after that song');
  }

  private persistPosition() {
    this.savePosition = Date.now();
    save('position', Math.round(this.playback.positionMs));
  }

  private remember(track: Track) {
    this.recent = [track, ...this.recent.filter((t) => t.key !== track.key)].slice(0, 24);
    save('recent', this.recent);
    this.played = logPlay(this.played, track);
    save('played', this.played);
    this.emitHome();
  }

  // ------------------------------------------------------------ likes, playlists, the library

  private toggleLike(track: Track) {
    const liked = this.likes.some((t) => t.key === track.key);
    this.likes = liked ? this.likes.filter((t) => t.key !== track.key) : [track, ...this.likes];
    save('likes', this.likes);
    this.emitLikes();
    this.emitLibrary();
  }

  private local(id: string) {
    if (id === LIKED) return this.likedList();
    const found = this.playlists.find((p) => p.id === id);
    return found?.smart ? { ...found, tracks: (this.smartNow[id] ??= this.chooseSmart(found.smart)) } : found;
  }

  private chooseSmart(rules: SmartRules) {
    return smartTracks(rules, this.played, this.playlists, (t) => this.likes.some((l) => l.key === t.key));
  }

  /** A smart playlist's songs and order are its rules'. */
  private ruled(id: unknown) {
    if (this.playlists.some((p) => p.id === id && p.smart)) throw new Problem('A smart playlist picks its own songs; change its rules instead');
  }

  private editLocal(id: string, change: (p: LocalPlaylist) => LocalPlaylist) {
    const found = this.playlists.find((p) => p.id === id);
    if (!found) throw new Problem('That playlist is gone');
    this.playlists = this.playlists.map((p) => (p.id === id ? (() => { const c = change(p); return { ...c, artworkUrl: c.tracks[0]?.artworkUrl }; })() : p));
    this.savePlaylists();
  }

  private savePlaylists() {
    save('playlists', this.playlists);
    this.emitLibrary();
  }

  private addToPlaylist(c: Command, track?: Track) {
    if (!track) return;
    if (!c.localId) throw new Problem('That playlist can only be changed where it lives');
    if (c.localId === LIKED) {
      if (!this.likes.some((t) => t.key === track.key)) this.toggleLike(track);
      return;
    }
    this.ruled(c.localId);
    const list = this.playlists.find((p) => p.id === c.localId);
    if (list?.tracks.some((t) => t.key === track.key)) throw new Problem(`It is already in ${list.title}`);
    this.editLocal(String(c.localId), (p) => ({ ...p, tracks: [...p.tracks, track] }));
  }

  private unsave(key: string) {
    this.saved = this.saved.filter((p) => p.key !== key);
    save('saved', this.saved);
    this.store.notice('Taken out of your library');
    this.emitLibrary();
  }

  private learn(playlists: Playlist[]) {
    for (const p of playlists) if (!this.known.has(p.key)) this.known.set(p.key, p);
  }

  /**
   * An artist's page, opened as a playlist: on SoundCloud their profile's tracks, where the song said whose they are,
   * and otherwise the songs a search of their service finds that are theirs (every one, when none says so).
   */
  private openArtist(provider: Track['provider'], name: string, id: string, sourceUrl: string) {
    if (!name.trim()) return;
    const key = `${provider}:artist-named:${name.trim()}`;
    const profile = provider === 'SOUNDCLOUD'
      ? (/^https:\/\/soundcloud\.com\/[^/?#]+$/.test(id) ? id : /^(https:\/\/soundcloud\.com\/[^/?#]+)\/[^?#]/.exec(sourceUrl)?.[1])
      : undefined;
    this.artistPages.set(key, { provider, name: name.trim(), profile });
    this.known.set(key, { key, id: `artist-named:${name.trim()}`, title: name.trim(), provider, ownerName: 'Artist', editable: false } as Playlist);
    return this.openPlaylist(key);
  }

  private artistPages = new Map<string, { provider: Track['provider']; name: string; profile?: string }>();

  /** What each artist's page shows besides their songs, by its key: see [artistTracks]. */
  private artistShown = new Map<string, ArtistPage>();

  /** Their songs, and their own picture where the service shows one (a SoundCloud profile's). */
  private async artistTracks(page: { provider: Track['provider']; name: string; profile?: string }): Promise<{ tracks: Track[]; picture?: string }> {
    if (page.profile) {
      const found = await ask<Playlist>('playlist', { key: `sc:user:${page.profile}` }).catch(() => undefined);
      if (found?.tracks?.length) return { tracks: found.tracks, picture: found.artworkUrl };
    }
    const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/ topic$/, '').trim();
    const mode = page.provider === 'SOUNDCLOUD' || page.provider === 'YOUTUBE_VIDEO' ? page.provider : 'YOUTUBE_MUSIC';
    const found = (await ask<{ tracks: Track[] }>('search', { q: page.name, mode })).tracks;
    const theirs = found.filter((t) => t.artists.some((a) => plain(a.name) === plain(page.name)));
    return { tracks: theirs.length ? theirs : found };
  }

  private async fetchPlaylist(key: string): Promise<Playlist> {
    const cached = this.fetched.get(key);
    if (cached && Date.now() - cached.at < 10 * 60_000) return cached.playlist;
    const artist = this.artistPages.get(key);
    if (artist) {
      const [{ tracks: songs, picture }, extra] = await Promise.all([
        this.artistTracks(artist),
        ask<{ popular: Track[]; rows: ArtistPage['rows'] }>('artist', { provider: artist.provider, name: artist.name, profile: artist.profile ?? '' })
          .catch(() => ({ popular: [] as Track[], rows: [] as ArtistPage['rows'] })),
      ]);
      // Their most played first, then the rest of their songs, each once.
      const seen = new Set<string>();
      const tracks = [...extra.popular, ...songs].filter((t) => { const k = `${t.provider}:${t.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
      extra.rows.forEach((row) => this.learn(row.playlists));
      this.artistShown.set(key, {
        name: artist.name, provider: artist.provider, picture, popular: extra.popular.length, rows: extra.rows,
        pageUrl: artist.profile,
      });
      const playlist = { ...this.known.get(key)!, tracks, trackCount: tracks.length, artworkUrl: picture ?? tracks[0]?.artworkUrl };
      this.fetched.set(key, { playlist, at: Date.now() });
      return playlist;
    }
    const found = await ask<Playlist>('playlist', { key });
    const listed = this.known.get(key) ?? this.saved.find((p) => p.key === key);
    const playlist: Playlist = listed ? {
      ...found,
      title: found.title === 'Playlist' ? listed.title : found.title,
      ownerName: found.ownerName ?? listed.ownerName,
      artworkUrl: listed.artworkUrl ?? found.artworkUrl,
    } : found;
    this.fetched.set(key, { playlist, at: Date.now() });
    return playlist;
  }

  private async openPlaylist(key: string) {
    this.openWanted = key;
    if (this.open?.key === key && this.fetched.has(key)) return this.emitLibrary();
    const listed = this.known.get(key) ?? this.saved.find((p) => p.key === key);
    this.open = listed ? { ...listed, tracks: [] } : undefined;
    this.openLoading = true;
    this.openError = undefined;
    this.emitLibrary();
    try {
      const playlist = await this.fetchPlaylist(key);
      if (this.openWanted === key) this.open = playlist;
    } catch (error) {
      if (this.openWanted === key) this.openError = error instanceof Error ? error.message : 'It would not open';
    } finally {
      if (this.openWanted === key) {
        this.openLoading = false;
        this.emitLibrary();
      }
    }
  }

  private async playPlaylist(key: string, startAt?: string, shuffle = false) {
    const playlist = this.open?.key === key && this.open.tracks?.length ? this.open : await this.fetchPlaylist(key);
    const tracks = playlist.tracks ?? [];
    if (!tracks.length) throw new Problem('Nothing in it can be played');
    this.markPlayed(key);
    if (shuffle && !this.queue.shuffle) this.queue = { ...this.queue, shuffle: true };
    return this.playFrom(tracks, tracks.find((t) => t.key === startAt) ?? (shuffle ? tracks[Math.floor(Math.random() * tracks.length)] : undefined), `PLAYLIST:${key}`);
  }

  // ------------------------------------------------------------ search, home, links

  /**
   * A search, bangs and all: `!sc daft punk` asks SoundCloud alone for "daft punk", whatever the page's own choice,
   * which stays as it was; the query keeps what was typed. A bang alone has chosen the service and asks nothing yet.
   */
  private tikTokId = 0;

  /**
   * A TikTok link: its song into "From TikTok". TikTok's own name for the sound when it is a song, found on YouTube
   * Music by this player's server; otherwise the sound itself, fetched through the server, decoded here and put to
   * Shazam by Song Find. A sound nobody knows is not kept: there is nowhere here to keep it.
   */
  private async openTikTok(link: string) {
    const id = ++this.tikTokId;
    const say = (part: import('../types').TikTok) => { if (id === this.tikTokId) this.store.part('tikTok', part); };
    say({ at: 'working', text: 'Reading the TikTok…' });
    try {
      const found = await ask<{ sound: { title: string; author: string; original: boolean; audio: boolean }; track?: Track }>('tiktok', { url: link });
      let track = found.track;
      if (!track && found.sound.audio) {
        say({ at: 'working', text: 'Asking Shazam…' });
        track = await this.shazamTikTok(link);
      }
      if (id !== this.tikTokId) return;
      if (!track) return say({ at: 'failed', text: 'Nobody knows that TikTok’s sound. Noctorium on your computer or phone can keep it under a name.' });
      let list = this.playlists.find((p) => p.title === FROM_TIKTOK && !p.smart);
      if (!list) {
        list = { id: `p${Date.now().toString(36)}`, title: FROM_TIKTOK, tracks: [], artworkUrl: track.artworkUrl };
        this.playlists = [...this.playlists, list];
      }
      if (!list.tracks.some((t) => t.key === track!.key)) this.editLocal(list.id, (p) => ({ ...p, tracks: [...p.tracks, track!] }));
      this.savePlaylists();
      say({ at: 'done', text: `${track.title} by ${track.artistLine} is in “${FROM_TIKTOK}”.`, track });
    } catch (error) {
      say({ at: 'failed', text: error instanceof Error ? error.message : 'Could not open that TikTok' });
    }
  }

  private async shazamTikTok(link: string): Promise<Track | undefined> {
    const response = await fetch(`/api/music?op=tiktokaudio&url=${encodeURIComponent(link)}`);
    if (!response.ok) return undefined;
    const context = new AudioContext();
    try {
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      const samples = downsample(decoded.getChannelData(0), decoded.sampleRate).subarray(0, SONG_FIND_RATE * 12);
      const reply = await fetch('/api/music?op=songfind', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: samples.slice().buffer });
      return ((await reply.json().catch(() => ({}))) as { track?: Track }).track;
    } finally {
      void context.close();
    }
  }

  private async runSearch(query: string, again = false) {
    const typed = query.trim();
    if (!typed) return;
    // People are found by the account service, and shown from `people`.
    if (this.search.kind === 'USERS') {
      this.search = { ...this.search, query: typed, loading: false, tracks: [], playlists: [], albums: [], artists: [] };
      this.store.part('search', this.search);
      return this.account.people.search(typed);
    }
    // A TikTok link is not searched: its song is found and put in "From TikTok".
    const tikTokLink = findTikTok(typed);
    if (tikTokLink) {
      if (typed === this.search.query && !again) return;
      this.search = { ...this.search, query: typed, loading: false, tracks: [], playlists: [], albums: [], artists: [] };
      this.store.part('search', this.search);
      return this.openTikTok(tikTokLink);
    }
    // A line of lyrics goes to YouTube Music, whose search matches the words inside songs; no bangs in a line of a song.
    const lyrics = this.search.kind === 'LYRICS';
    const { query: words, bang } = lyrics ? { query: typed, bang: undefined } : parseBangs(typed);
    const q = words.trim();
    const mode = lyrics ? 'YOUTUBE_MUSIC' : bang?.mode ?? this.search.mode;
    if (!again && typed === this.search.query && !this.search.loading && (this.search.tracks.length || !q)) return;
    const id = ++this.searchId;
    const changed = typed !== this.search.query;
    const searching = !!q && SEARCHABLE.has(mode);
    this.search = {
      ...this.search, query: typed, searchBang: bang?.typed, activeSearchMode: mode, loading: searching,
      ...(changed || again ? { tracks: [], playlists: [], albums: [], artists: [] } : {}),
    };
    this.store.part('search', this.search);
    if (!q) return;
    if (!searching) throw new Problem('Bandcamp, Spotify, Apple Music, Deezer and Tidal are searched by Noctorium on your computer or phone');
    try {
      const found = await ask<Omit<Search, 'query' | 'mode' | 'loading'>>('search', { q, mode, kind: lyrics ? 'MUSIC' : this.search.kind ?? 'MUSIC' });
      if (id !== this.searchId) return;
      this.learn(found.playlists);
      this.learn(found.albums.map((a) => ({
        key: a.id, id: a.id.slice(3), title: a.title, provider: a.provider, ownerName: a.artists.map((x) => x.name).join(', '),
        artworkUrl: a.artworkUrl, editable: false,
      })));
      this.search = { ...this.search, ...found, loading: false };
    } catch (error) {
      if (id === this.searchId) this.search = { ...this.search, loading: false };
      throw error;
    } finally {
      if (id === this.searchId) this.store.part('search', this.search);
    }
  }

  private async loadHome() {
    if (this.homeLoading) return;
    this.homeLoading = true;
    this.homeError = undefined;
    this.emitHome();
    try {
      const { sections } = await ask<{ sections: Section[] }>('home');
      this.sections = sections;
      sections.forEach((s) => this.learn(s.playlists));
    } catch (error) {
      this.homeError = error instanceof Error ? error.message : 'Home would not load';
    } finally {
      this.homeLoading = false;
      this.emitHome();
    }
  }

  private async openLink(text: string) {
    const found = await ask<{ track?: Track; playlist?: Playlist }>('link', { url: text });
    if (found.track) return this.playFrom([found.track], found.track, 'LINK');
    if (found.playlist) {
      if (found.playlist.title) this.learn([found.playlist]);
      go(`/playlist/${encodeURIComponent(found.playlist.key)}`);
      return this.openPlaylist(found.playlist.key);
    }
  }

  // ------------------------------------------------------------ lyrics, the look, the sleep timer

  private async loadLyrics(track: Track, force: boolean) {
    if (!force && this.lyrics.trackKey === track.key) return;
    await findLyrics(track, this.prefs.lyricsProvider, (lyrics) => {
      if (this.playback.track && this.playback.track.key !== track.key && lyrics.trackKey !== this.playback.track.key) return;
      this.lyrics = lyrics;
      this.store.part('lyrics', lyrics);
    });
  }

  /**
   * The playing cover's colour, looked for while anything is drawn in it -- the artwork's accent, or a light that
   * follows the artwork -- and the settings sent again with it. The last song's colour stands until the next one's
   * cover has been read, so the page eases from one to the other rather than through the theme's own.
   */
  private refreshArtwork() {
    const url = this.playback.track?.artworkUrl;
    // A song with no cover has no colour, and the theme's own stands.
    if (!url) this.artworkColour = undefined;
    this.emitSettings();
    if (!wantsArtwork(this.prefs.theme, this.prefs.accent) || !url) return;
    const key = this.playback.track?.key;
    coverColour(url).then((colour) => {
      if (this.playback.track?.key !== key) return;
      this.artworkColour = colour;
      this.emitSettings();
    });
  }

  private setSleep(c: Command) {
    window.clearInterval(this.sleepTimer);
    const minutes = Number(c.minutes);
    if (c.how === 'off') {
      this.sleepEndsAt = undefined;
      this.sleepAtEnd = false;
    } else if (c.how === 'endOfTrack') {
      this.sleepEndsAt = undefined;
      this.sleepAtEnd = true;
    } else if (Number.isFinite(minutes) && minutes > 0) {
      const from = c.how === 'extend' && this.sleepEndsAt ? this.sleepEndsAt : Date.now();
      this.sleepEndsAt = from + minutes * 60_000;
      this.sleepAtEnd = false;
    }
    if (this.sleepEndsAt) {
      this.sleepTimer = window.setInterval(() => {
        if (!this.sleepEndsAt) return;
        if (Date.now() >= this.sleepEndsAt) {
          window.clearInterval(this.sleepTimer);
          this.sleepEndsAt = undefined;
          if (this.playback.status === 'playing') this.toggle();
          this.store.notice('Sleep well');
        }
        this.emitPlayback();
      }, 1000);
    }
    this.emitPlayback();
  }

  // ------------------------------------------------------------ ListenBrainz

  private async connectListenBrainz(token: string) {
    const clean = token.trim();
    if (!clean) throw new Problem('Paste the token from listenbrainz.org/settings');
    this.listenbrainz = { status: 'connecting' };
    this.emitSettings();
    try {
      const reply = await fetch('https://api.listenbrainz.org/1/validate-token', { headers: { Authorization: `Token ${clean}` } }).then((r) => r.json());
      if (!reply.valid) throw new Problem('ListenBrainz does not know that token');
      this.prefs.listenbrainzToken = clean;
      this.prefs.listenbrainzUser = reply.user_name;
      this.savePrefs();
      this.listenbrainz = { status: 'connected', username: reply.user_name };
    } catch (error) {
      this.listenbrainz = { status: 'error', message: error instanceof Problem ? error.message : 'ListenBrainz could not be reached' };
      throw error instanceof Problem ? error : new Problem('ListenBrainz could not be reached');
    } finally {
      this.emitSettings();
    }
  }

  /** Counts what was actually heard: time moving forward while playing, not a jump from a seek. */
  private heard(positionMs: number, playing: boolean) {
    const l = this.listen;
    if (l.generation !== this.generation) return;
    if (playing && l.lastAt > 0) {
      const step = positionMs - l.lastAt;
      if (step > 0 && step < 2500) l.heardMs += step;
    }
    l.lastAt = positionMs;
    if (playing && !l.nowPlaying) {
      l.nowPlaying = true;
      this.submit('playing_now');
    }
    const duration = this.playback.durationMs;
    // Last.fm's rule, which ListenBrainz follows: half the track, or four minutes, whichever is first.
    if (!l.sent && duration >= 30_000 && l.heardMs >= Math.min(duration / 2, 240_000)) this.submitListen(false);
    if (!l.counted && this.playback.track && listenCounts(l.heardMs, duration)) {
      l.counted = true;
      this.account.played(this.playback.track, l.heardMs, l.startedAt);
    }
  }

  private submitListen(force: boolean) {
    const l = this.listen;
    if (l.sent || l.generation !== this.generation) return;
    const duration = this.playback.durationMs;
    if (!force && !(duration >= 30_000 && l.heardMs >= Math.min(duration / 2, 240_000))) return;
    l.sent = true;
    this.submit('single', l.startedAt);
    if (this.playback.track) this.account.scrobbled(this.playback.track, l.startedAt, l.heardMs, duration);
  }

  private submit(kind: 'single' | 'playing_now', listenedAt?: number) {
    const token = this.prefs.listenbrainzToken;
    const t = this.playback.track;
    if (!token || !t) return;
    const listen: Record<string, unknown> = {
      track_metadata: {
        artist_name: t.artists[0]?.name ?? t.artistLine,
        track_name: t.title,
        ...(t.album ? { release_name: t.album.title } : {}),
        additional_info: {
          media_player: 'Noctorium', submission_client: 'Noctorium web player', submission_client_version: version,
          music_service: isYouTube(t) ? 'youtube.com' : 'soundcloud.com', origin_url: t.sourceUrl,
          ...(this.playback.durationMs ? { duration_ms: Math.round(this.playback.durationMs) } : {}),
        },
      },
    };
    if (listenedAt) listen.listened_at = listenedAt;
    fetch('https://api.listenbrainz.org/1/submit-listens', {
      method: 'POST',
      headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ listen_type: kind, payload: [listen] }),
    }).then((r) => {
      if (kind === 'single' && r.ok) {
        this.scrobbles++;
        this.emitSettings();
      }
      if (r.status === 401) {
        this.listenbrainz = { status: 'error', message: 'ListenBrainz no longer accepts the token' };
        this.emitSettings();
      }
    }).catch(() => undefined);
  }

  // ------------------------------------------------------------ the library as a file

  exportLibrary(): string {
    return JSON.stringify({ kind: 'noctorium-web-library', version: 1, saved: new Date().toISOString(), data: everything() }, null, 2);
  }

  private importLibrary(data: unknown) {
    const root = data as { kind?: string; data?: Record<string, unknown> };
    if (root?.kind !== 'noctorium-web-library' || !root.data) throw new Problem('That is not a library this player saved');
    const d = root.data;
    const tracks = (v: unknown) => (Array.isArray(v) ? (v as Track[]).filter((t) => t && t.key && t.id && t.provider) : []);
    this.likes = tracks(d.likes);
    this.pinned = tracks(d.pinned);
    this.recent = tracks(d.recent);
    this.playlists = Array.isArray(d.playlists) ? (d.playlists as LocalPlaylist[]).filter((p) => p && p.id && p.title).map((p) => ({ ...p, tracks: tracks(p.tracks) })) : [];
    this.saved = Array.isArray(d.saved) ? (d.saved as Playlist[]).filter((p) => p && p.key && p.title) : [];
    if (d.prefs && typeof d.prefs === 'object') this.prefs = { ...DEFAULTS, ...(d.prefs as Partial<Prefs>) };
    save('likes', this.likes);
    save('pinned', this.pinned);
    save('recent', this.recent);
    save('playlists', this.playlists);
    save('saved', this.saved);
    this.savePrefs();
    this.listenbrainz = this.prefs.listenbrainzToken ? { status: 'connected', username: this.prefs.listenbrainzUser } : { status: 'disconnected' };
    this.emitSettings();
    this.emitLikes();
    this.emitLibrary();
    this.emitHome();
    this.store.notice('Your library is back', 'good');
  }
}
