/*
 * What the page is told by `noctorium web`, one type per part of the state. These mirror Wire.kt in
 * Noctorium-cli field for field; a change there is a change here.
 */

export type Provider =
  | 'YOUTUBE_MUSIC' | 'YOUTUBE_VIDEO' | 'SOUNDCLOUD' | 'SPOTIFY' | 'BANDCAMP' | 'APPLE_MUSIC' | 'DEEZER' | 'TIDAL' | 'LOCAL';

export interface Artist { id: string; name: string; provider: Provider }

export interface Album { id: string; title: string; artists: Artist[]; provider: Provider; artworkUrl?: string }

export interface Track {
  key: string;
  provider: Provider;
  id: string;
  title: string;
  artists: Artist[];
  artistLine: string;
  album?: Album;
  durationMs?: number;
  artworkUrl?: string;
  sourceUrl: string;
}

export interface Playlist {
  key: string;
  id: string;
  title: string;
  provider: Provider;
  ownerName?: string;
  artworkUrl?: string;
  trackCount?: number;
  isPublic?: boolean;
  editable: boolean;
  sourceUrl?: string;
  tracks?: Track[];
  /** A service's own liked songs, as Noctorium decides it. */
  liked?: boolean;
}

/** [smart]: a smart playlist's rules; its [tracks] are what they chose when it was last opened. */
export interface LocalPlaylist { id: string; title: string; tracks: Track[]; artworkUrl?: string; smart?: import('./smart').SmartRules }

export interface Sleep { kind: 'off' | 'countdown' | 'endOfTrack'; remainingMs?: number }

export interface Playback {
  status: 'idle' | 'resolving' | 'playing' | 'paused' | 'error';
  track?: Track;
  error?: string;
  volume: number;
  positionMs: number;
  durationMs: number;
  muted: boolean;
  boost: boolean;
  output: 'computer' | 'browser';
  sleep: Sleep;
  /** A Spotify song the account's own Spotify app is playing, rather than the computer or this tab. */
  onSpotify?: boolean;
  at: number;
  /**
   * The booster's level as chosen, 100 to 1000 (`boost` is whether it is on where the music is now), and whether
   * it can reach the sound there at all: not Spotify playing in its own app, nor YouTube in the hosted player's
   * embedded one. These, down to analysisKind, come from a Noctorium from the Audacious release on.
   */
  volumeBoostPercent?: number;
  volumeBoostAvailable?: boolean;
  /** Base's StreamFormat.describe(): "Opus, stereo, 48 kHz, 128 kbit/s"; absent when nothing is known. */
  format?: string;
  /** The music stops when this song ends, and the queue waits on the next. */
  stopAfterCurrent?: boolean;
  /** What the computer's player can measure for a visualiser now; NONE while this tab is the speaker. */
  analysisKind?: 'NONE' | 'LEVELS' | 'SPECTRUM';
}

/**
 * What autoplay is doing after the queue, as Noctorium on a computer says it, and its terminal's Queue page with
 * it: off; the queue repeats; songs lined up; Spotify carrying on by itself; looking; none came back; not yet.
 */
export type AutoplayState = 'off' | 'repeating' | 'ready' | 'spotify' | 'waiting' | 'nothing' | 'later';

export interface Queue {
  tracks: Track[];
  currentIndex: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  origin?: string;
  /**
   * Autoplay's songs, lined up after the queue but not in it until they play or are kept, and where they come
   * from. These, down to autoplay, come from Noctorium on a computer; the hosted player's radio sends none.
   */
  suggestions?: Track[];
  suggestionsFrom?: string;
  /** Spotify, playing on Spotify itself, chooses what comes next; next asks it to move on. */
  continuesElsewhere?: boolean;
  /** Whether next would go anywhere. */
  hasNext?: boolean;
  autoplay?: AutoplayState;
  /** The radio the queue is ("Chill radio"), from a song, an artist or a mood; its songs can be thumbed down. */
  radio?: string;
  /** The whole queue's length, of the songs whose length is known, and the songs' before the one playing. */
  durationMs?: number;
  elapsedBeforeMs?: number;
}

export interface Section { id: string; title: string; subtitle?: string; provider: Provider; tracks: Track[]; playlists: Playlist[] }

export interface Home { sections: Section[]; loading: boolean; recent: Track[]; pinned: Track[]; error?: string; filter: string }

export interface Search {
  query: string;
  mode: 'HYBRID' | 'SOUNDCLOUD' | 'YOUTUBE_MUSIC' | 'YOUTUBE_VIDEO' | 'BANDCAMP' | 'SPOTIFY' | 'DEEZER' | 'TIDAL' | 'APPLE_MUSIC';
  loading: boolean;
  tracks: Track[];
  playlists: Playlist[];
  albums: Album[];
  artists: Artist[];
  /**
   * The bang in force, as typed ("!sc"), and the search it chose -- or the page's own mode without one. The
   * query keeps what was typed, bang and all.
   */
  searchBang?: string;
  activeSearchMode?: Search['mode'];
  /** What the search looks for: everything (MUSIC), or only PLAYLISTS. */
  kind?: 'MUSIC' | 'RADIO' | 'ARTISTS' | 'PLAYLISTS' | 'LYRICS' | 'USERS';
  /** The radio stations found, while [kind] is RADIO. From 0.80 on; the hosted player finds none. */
  stations?: Track[];
}

/** A row of an artist's page: Albums, Singles & EPs, Playlists, as the service has them. */
export interface ArtistRow { title: string; playlists: Playlist[] }

/** What an artist's page shows besides their songs. */
export interface ArtistPage {
  name: string;
  provider: Provider;
  picture?: string;
  banner?: string;
  about?: string;
  /** "7.22M followers". */
  followers?: string;
  pageUrl?: string;
  /** How many of the open page's first songs are their most played. */
  popular: number;
  rows: ArtistRow[];
}

export interface Library {
  playlists: Playlist[];
  local: LocalPlaylist[];
  loading: boolean;
  loaded: boolean;
  error?: string;
  needsSoundCloudUsername: boolean;
  open?: Playlist;
  openLocal?: LocalPlaylist;
  openLoading: boolean;
  openError?: string;
  enriching: boolean;
  /** The artist whose page is open. */
  artist?: ArtistPage;
  /** Pinned playlists' keys, in pin order: `local:<id>` for one's own, a service playlist's `key`. */
  pinned?: string[];
}

export interface Channel { pageId: string; name: string; authUser: number; photoUrl?: string; handle?: string; selected: boolean }

export interface Likes {
  keys: string[];
  busy: string[];
  soundCloudReady: boolean;
  youTubeReady: boolean;
  channels: Channel[];
  /** Hearts on Spotify songs go to its Liked Songs. Not in the hosted player. */
  spotifyReady?: boolean;
}

/** [words]: when each word starts, from lyrics timed word by word. */
export interface LyricLine { text: string; startMs?: number; words?: number[] }

export interface LyricsSource {
  provider: string;
  name: string;
  status: 'searching' | 'found' | 'link_only' | 'not_found' | 'needs_key' | 'error';
  synced: boolean;
  lines: LyricLine[];
  sourceUrl?: string;
  attribution?: string;
  message?: string;
  detail?: string;
}

export interface Lyrics { trackKey?: string; loading: boolean; sources: LyricsSource[]; selected?: string; error?: string }

export interface Account { status: 'disconnected' | 'checking' | 'connected' | 'warning' | 'error'; detail?: string; hint?: string }

/**
 * A scrobbler: Last.fm, Libre.fm or ListenBrainz. While Last.fm or Libre.fm waits for Noctorium to be allowed,
 * [approvalUrl] is the page to allow it on, to open or copy in this browser.
 */
export interface Service { status: 'disconnected' | 'connecting' | 'awaiting_approval' | 'connected' | 'error'; username?: string; message?: string; approvalUrl?: string }

/** One of Bandcamp's genres, which Home can have a row of best-sellers for. */
export interface Genre { name: string; title: string }

/** One of a setting's choices, with what it means. */
export interface Choice { name: string; title: string; description?: string }

/** Bandcamp: a name rather than a sign-in, whose collection the library shows, and the genres Home has rows for. */
export interface Bandcamp {
  /** The name in bandcamp.com/<name>; blank for none. */
  username: string;
  /** What the fan calls themselves, once Bandcamp has confirmed the name since Noctorium started. */
  fanName: string;
  checking: boolean;
  message?: string;
  /** The genres Home has a row for, by name, in their order. */
  genres: string[];
  allGenres: Genre[];
  /** The name Noctorium on the computer shows, to be offered here too. */
  desktop?: string;
}

export interface SpotifyDevice { id: string; name: string; type: string; active: boolean; restricted: boolean; volume?: number }

/** Spotify's two sign-ins, and where its songs play once the Premium one is made. */
export interface Spotify {
  connected: boolean;
  connecting: boolean;
  account: string;
  message?: string;
  /** The Premium sign-in: Spotify songs can play in the account's own Spotify app. */
  canPlay: boolean;
  playsOnSpotify: boolean;
  /** The client id signing in goes through; blank until the listener gives their own. */
  app?: string;
  /** Where the account's Spotify is open, as last asked; empty until asked. */
  devices: SpotifyDevice[];
  /** The device chosen, by Spotify's id; blank for whichever Spotify has active. */
  device: string;
  /**
   * Spotify with nobody signed in, from a Noctorium that has it: the public playlists the library follows, in the
   * order they were added, each as last read; addingPublicPlaylist while one is read before it is added; and
   * publicMessage, what the last addition or removal said, apart from [message], which is the sign-in's.
   */
  publicPlaylists?: SpotifyPublicPlaylist[];
  addingPublicPlaylist?: boolean;
  publicMessage?: string;
  /** The import of Spotify's data download, while it runs and once it has. */
  dataImport?: SpotifyImport;
  /**
   * Base's own words, shown as they are, as every player shows them: what following public playlists can and cannot
   * do, over the box for a link; how to get Spotify's data download; and what its import leaves out.
   */
  publicLimits?: string;
  dataExportHow?: string;
  dataExportLimits?: string;
  /** The largest file the import's upload takes, in bytes. */
  importLimitBytes?: number;
}

/**
 * One public Spotify playlist followed without a sign-in: [title] is blank until it has been read once, and
 * [lastError] says why the last read did not work, the copy before it still the one in the library. [mayBeLonger]
 * is a page that showed its most, the first hundred songs.
 */
export interface SpotifyPublicPlaylist {
  id: string;
  title: string;
  owner: string;
  songCount?: number;
  mayBeLonger: boolean;
  lastError?: string;
  artworkUrl?: string;
  /** Its address on Spotify. */
  url: string;
}

/** What the last import of Spotify's data download made. */
export interface SpotifyImportSummary { playlists: number; songs: number; likedSongs: number; replaced: number; emptyPlaylists: number; savedAlbums: number; message: string }

/** The import of Spotify's data download: under way and how far, or what came of the last one -- [failed] when it did not happen. */
export interface SpotifyImport { importing: boolean; progress?: string; message?: string; failed: boolean; summary?: SpotifyImportSummary }

/**
 * The link pasted last, and what came of it: canKeepInLibrary while it is a public Spotify playlist, read from its
 * public page, that the library does not follow yet -- Keep in library is spotifyPublicAdd with its url.
 */
export interface Link {
  status: 'idle' | 'opening' | 'done' | 'failed';
  url?: string;
  provider?: Provider;
  kind?: 'track' | 'playlist' | 'short';
  message?: string;
  trackCount: number;
  canKeepInLibrary: boolean;
}

/**
 * Apple Music, signed in with the token Apple's web player keeps in its media-user-token cookie, pasted here: a page
 * cannot read another site's cookies, nor show Apple's sign-in to Noctorium.
 */
export interface AppleMusic {
  connected: boolean;
  checking: boolean;
  /** The storefront the catalogue is read in, "us" or "gb": the account's once signed in, the computer's before. */
  storefront: string;
  /** A MusicKit developer token of the listener's own is in use, rather than the one Apple's web player is served. */
  ownDeveloperToken: boolean;
  message?: string;
  /** Where the cookie is, and what signing in adds. */
  how: string[];
}

/** Deezer: a public profile rather than a sign-in, whose playlists, loved tracks and albums the library shows. */
export interface Deezer {
  /** The profile's number, deezer.com/profile/<number>; blank for none. */
  profileId: string;
  found: boolean;
  /** The profile's own name, as Deezer gave it. */
  name: string;
  checking: boolean;
  message?: string;
}

/**
 * Tidal: its own sign-in page, through a Tidal app of the listener's own until Noctorium has one, which answers to
 * [redirectUri] on the computer running Noctorium -- so the browser that signs in has to be on that computer.
 */
export interface Tidal {
  /** A Tidal app is in force, so signing in is possible. */
  configured: boolean;
  /** It is the listener's own, from developer.tidal.com. */
  ownApp: boolean;
  /** Tidal's catalogue can be read: somebody is signed in, or the app's secret is known. */
  readsCatalogue: boolean;
  connected: boolean;
  connecting: boolean;
  account: string;
  /** The address to register among the app's redirect URIs, exactly as written. */
  redirectUri: string;
  /** Where a Tidal app is registered. */
  developerPortal: string;
  message?: string;
}

export interface Theme {
  name: string;
  title: string;
  family: string;
  background: string;
  panel: string;
  card: string;
  text: string;
  subtext: string;
  accent: string;
  light: boolean;
  /** How it is drawn beyond its colours, by Base's ThemeSkin: STANDARD, WINDOWS_98 or WINDOWS_XP. */
  skin?: string;
  /** With the 98 skin, the scheme it is drawn in: 98's own grey, or Noctorium 98's night. */
  windows98?: Windows98;
  /**
   * The colour of writing on the accent, as Base's onAccent has it: near-black on the Glow themes' white, white on a
   * deep accent. Absent from a Noctorium from before it was sent, and then worked out here the same way.
   */
  onAccent?: string;
  /** The light the Glow themes lay across their page, under everything on it; absent for every other theme. */
  glow?: Glow;
}

/**
 * Base's ThemeGlow: colour laid over the page in each of the shapes, one gradient each, at strength times the shape's
 * own where it is brightest, fading through Base's falloff to nothing. In the theme in force the colour is the light
 * for the song playing -- the cover's, for Afterglow -- and in the list of themes each one's own.
 */
export interface Glow {
  colour: string;
  followsArtwork: boolean;
  /** Base's GlowPlacement: ARTWORK or TOP. The shapes are what is drawn; the name is for saying so. */
  placement: string;
  strength: number;
  shapes: GlowShape[];
}

/**
 * One of a glow's gradients: a pool, a circle centred x and y of the page's width and height from its top left and
 * reaching radius of its longer side; or a band, across the whole width from the top to depth of the way down.
 */
export type GlowShape =
  | { kind: 'pool'; x: number; y: number; radius: number; strength: number }
  | { kind: 'band'; depth: number; strength: number };

/**
 * Base's Windows98Palette: every colour the 98 skin draws its bevels, title bars, lists and desktop in, as 98 drew
 * them from the scheme chosen in its Display Properties.
 */
export interface Windows98 {
  face: string;
  highlight: string;
  light: string;
  shadow: string;
  darkShadow: string;
  window: string;
  text: string;
  greyText: string;
  selection: string;
  selectionText: string;
  title: string;
  titleEnd: string;
  inactiveTitle: string;
  inactiveTitleEnd: string;
  titleText: string;
  tooltip: string;
  desktop: string;
  /** A dark face, on which whatever 98 took to be pale has to be turned round. */
  dark: boolean;
}

export interface Settings {
  theme: string;
  themes: Theme[];
  colours: Theme;
  accent: string;
  accents: string[];
  progressBarStyle: string;
  timeDisplay: string;
  skipNonMusic: boolean;
  /** What finds songs is Noctorium's own engine, not the original. Only where Noctorium itself is the server. */
  noctoriumEngine?: boolean;
  noctoriumPlayer?: boolean;
  /** The computer keeps each song once loaded; on by default. Only where Noctorium itself is the server. */
  songCache?: boolean;
  songCacheMb?: number;
  youtubeHistory: boolean;
  /** A music link pasted into the search box plays at once, with no Enter. Missing from a Noctorium before 0.31.1. */
  playLinksFromSearch?: boolean;
  lyricsProvider?: string;
  discord: boolean;
  animations: boolean;
  exportFolder?: string;
  youtube: Account;
  soundcloud: Account;
  youtubeChannel: string;
  soundCloudUsername: string;
  spotifyConnected: boolean;
  spotifyConnecting: boolean;
  spotifyAccount: string;
  /** These, down to sleepFade, come from Noctorium on a computer; the hosted player has none of them. */
  spotify?: Spotify;
  bandcamp?: Bandcamp;
  /** Apple Music, Deezer and Tidal, from a Noctorium that has them. */
  appleMusic?: AppleMusic;
  deezer?: Deezer;
  tidal?: Tidal;
  /**
   * What goes above the sign-in or setup of each service in beta, by provider: Base's one warning, for Spotify,
   * Bandcamp, Apple Music, Deezer and Tidal, and none for YouTube Music, YouTube or SoundCloud. A Noctorium from
   * before the warning sends none, and Base's own, in base/serviceStanding.ts, stands in.
   */
  betaWarnings?: Partial<Record<Provider, string>>;
  /** How fast it plays, 1 being as recorded, from 0.5 to 2. */
  playbackSpeed?: number;
  /** The services a Hybrid search asks, by name, and every one it could. */
  hybridSearch?: string[];
  hybridServices?: string[];
  /** Seconds a sleep timer fades out over; zero for none. */
  sleepFade?: number;
  /** Seconds one song fades into the next; zero for none. Kept by both the hosted player and Noctorium. */
  crossfade?: number;
  /** How much of a radio is the listener's own songs, out of a hundred; 0, all new. */
  radioMix?: number;
  /** Voice down, out of a hundred, for singing along. */
  voiceDown?: number;
  lastfm: Service;
  /** Libre.fm, signed in to as Last.fm is. The hosted player has neither, and says it is not connected. */
  librefm: Service;
  listenbrainz: Service;
  scrobbles: number;
  connectEnabled: boolean;
  desktopYouTube: boolean;
  desktopSoundCloud: boolean;
  message?: string;
  version: string;
  /** Served by Noctorium's desktop app to a front-end: the page takes the app's own layout. */
  desktopApp?: boolean;
  /** The desktop app's player bar, by PlayerBarStyle's name, for its front-ends. Missing before 0.71. */
  playerBarStyle?: string;
  /** How the desktop app is set out, for its front-ends. Missing before 0.76. */
  desktop?: { barPosition?: string };
  /** Carry on with similar songs when the queue runs out. */
  autoplay?: boolean;
  /**
   * Where autoplay's songs come from, by name, and the choices; whether it leaves out what played lately; and
   * whether the queue is kept between launches. Noctorium on a computer only.
   */
  autoplayFrom?: string;
  autoplaySources?: Choice[];
  avoidRecent?: boolean;
  keepQueue?: boolean;
  /**
   * Whether the taskbar the 98 and XP themes draw shows the clock in its tray. A Noctorium on the computer from
   * before the switch does not send it, and its clock shows.
   */
  taskbarClock?: boolean;
  /** Every seek bar, in core's order, with what it is; Slider among them from the Audacious release on. */
  progressBarStyles?: Choice[];
  /**
   * The desktop-music-player look's choices, which every player shares: the visualiser, the queue table's
   * columns, the status bar, the icon set, and what a song picked on Home plays after it -- each with its choices.
   */
  visualiser?: string;
  visualiserStyles?: Choice[];
  queueColumns?: string[];
  allQueueColumns?: Choice[];
  statusBar?: boolean;
  iconSet?: string;
  /** Where Settings is: a gear beside the picture at the top (home, the default), or among the pages (toolbar). From 0.40 on. */
  settingsButton?: 'home' | 'toolbar';
  iconSets?: Choice[];
  homePlay?: string;
  homePlays?: Choice[];
  /** How Home is laid out, by Base's HomeLayout. */
  homeLayout?: string;
  /**
   * Whether the first-time setup is finished or skipped. Absent from a Noctorium from before there was one, which is
   * taken as done: see components/FirstTimeSetup.tsx.
   */
  setupDone?: boolean;
  /** The artists and moods (by Base's Mood name) the listener said they like, from 0.54 on. */
  taste?: { artists: string[]; moods: string[] };
  /** "Discover weekly", and the sound preset the settings match (Base's SoundPreset), if any. Noctorium on a computer only. */
  discoverWeekly?: boolean;
  soundPreset?: string;
  homeLayouts?: Choice[];
  /** The volume's look, day and night, own themes and looks, the buttons and the lyrics. From 0.50 on. */
  more?: import('./base/more').More;
  /**
   * How the badge that says where a song comes from is drawn, by ServiceBadgeStyle's name -- MARKS, each service's
   * own, or LETTERS, as the badges were -- and the choices. A Noctorium from before the marks sends neither.
   */
  serviceBadgeStyle?: string;
  serviceBadgeStyles?: Choice[];
  /** Noctorium's own icon, by AppIconStyle's name: NEW or CLASSIC; and the choices. */
  appIconStyle?: string;
  appIconStyles?: Choice[];
}

export interface Download { track: Track; bytes: number; at: number }
export interface Job { track: Track; stage: 'queued' | 'downloading' | 'failed'; progress: number; detail?: string }
export interface Downloads { entries: Download[]; active: Job[]; message?: string; canSaveAsMp3: boolean }

export interface Peer { id: string; name: string; kind: string }
export interface Connect { available: boolean; enabled: boolean; thisDevice: string; devices: Peer[]; target?: Peer; controlledBy?: string; busy: boolean }

/** Listen Together: the room this Noctorium, or this tab, is in. */
export interface Together {
  says: string;
  code?: string;
  link?: string;
  members: { id: number; name: string; avatar?: string; host: boolean }[];
  isHost: boolean;
  mayControl: boolean;
  everyone: boolean;
  busy: boolean;
  message?: string;
  /** A party, and the page friends add songs from: what the QR code says. */
  party?: boolean;
  partyLink?: string;
}

export interface SignIn { state: 'idle' | 'waiting' | 'checking' | 'done' | 'failed'; code?: string; message?: string }

export interface NoctoriumAccount { signedIn: boolean; name?: string; email?: string; streams: number; hours: number; message?: string; deviceCode?: string; deviceUrl?: string; verifyWith?: ('totp' | 'telegram')[] | null; verifyStrict?: boolean; verified?: string[];
  /** For the account page, from a Noctorium from 0.40 on: the picture, which proofs a change asks for, and which pictures can be borrowed. */
  avatar?: string; hasPassword?: boolean; twoStep?: { totp: boolean; telegram: boolean }; linked?: { discord: boolean; telegram: boolean };
  /** A profile change on its way, and what the service said against the last one. */
  profileBusy?: boolean; profileError?: string;
  /** From a service with people: what the account is found by, whether it is for its friends alone, and how many of each. */
  username?: string; private?: boolean; friends?: number; followers?: number; following?: number }

/** Somebody on Noctorium, in words; see People.kt in Noctorium-Base. */
/** A song somebody is playing, and one they played; null where it may not be seen. */
export interface PersonTrack { title: string; artist: string; album?: string | null; artworkUrl?: string | null; url?: string | null; provider?: string | null }
export interface PersonPlay { title: string; artist: string; provider?: string; playedAt?: string }
export interface Person {
  username: string; name: string; avatar?: string; following: boolean; followsYou: boolean; friends: boolean; line: string; followLabel: string; about: string;
  visible?: boolean; nowPlaying?: PersonTrack | null; recentPlays?: PersonPlay[] | null;
}
export interface People { query: string; list: 'friends' | 'followers' | 'following'; searching: boolean; found: Person[]; opened?: Person; loading: boolean; nobody: string; error?: string }

export interface State {
  settings?: Settings;
  playback?: Playback;
  queue?: Queue;
  home?: Home;
  search?: Search;
  library?: Library;
  likes?: Likes;
  lyrics?: Lyrics;
  downloads?: Downloads;
  connect?: Connect;
  together?: Together;
  signIn?: SignIn;
  account?: NoctoriumAccount;
  people?: People;
  /** From a Noctorium that tells of pasted links; the hosted player sends none. */
  link?: Link;
  tikTok?: TikTok;
}

/**
 * A TikTok link pasted into Search: its song being found ('working', text saying on what), in "From TikTok"
 * ('done', with the track), a sound nobody knows kept and waiting for a name ('naming'), or 'failed'.
 */
export interface TikTok { at: 'idle' | 'working' | 'naming' | 'done' | 'failed'; text?: string; caption?: string; track?: Track }

export type Command = { type: string; [field: string]: unknown };
