import type { SettingEntry } from '../base/settingsSearch';

/*
 * Every setting, for Settings' sections and its search box: where each lives, what it does, and the other words
 * people use for it (US spellings among them) -- "dark mode" for the theme, "louder" for the booster. Base's
 * SettingsSearch finds among them; a test makes sure every setting on the pages has one, and every one a setting.
 */

export interface Page { id: string; section: string; title: string }

/** The sections, in order, each a chip at the top of Settings, and their pages, each a tab under it. */
export const SECTIONS = ['You', 'Look', 'Listening', 'Services', 'This device', 'About'] as const;
export type Section = (typeof SECTIONS)[number];

export const PAGES: Page[] = [
  { id: 'you', section: 'You', title: 'Accounts and listening' },
  { id: 'look-theme', section: 'Look', title: 'Theme and colours' },
  { id: 'look-player', section: 'Look', title: 'Player' },
  { id: 'look-now-playing', section: 'Look', title: 'Now playing' },
  { id: 'look-layout', section: 'Look', title: 'Typeface and layout' },
  { id: 'look-keys', section: 'Look', title: 'Keys' },
  { id: 'listening-playback', section: 'Listening', title: 'Playback' },
  { id: 'listening-sound', section: 'Listening', title: 'Sound' },
  { id: 'listening-search', section: 'Listening', title: 'Search' },
  { id: 'listening-engine', section: 'Listening', title: 'Engine and song cache' },
  { id: 'services', section: 'Services', title: 'Services' },
  { id: 'device', section: 'This device', title: 'This device' },
  { id: 'about', section: 'About', title: 'About' },
];

/**
 * A setting, the page it is on, and the build it is in when only one has it. One shown only some of the time names the
 * setting it is shown with, lit up in its place while it is not on the page.
 */
export interface Entry extends SettingEntry { page: string; only?: 'hosted' | 'web'; shownWith?: string }

const e = (page: string, id: string, title: string, description: string, keywords: string[] = [], only?: Entry['only'], shownWith?: string): Entry => {
  const where = PAGES.find((p) => p.id === page)!;
  return { id, page, title, description, keywords, only, shownWith, section: where.title === where.section ? where.section : `${where.section} › ${where.title}` };
};

/** What a scrobbler's sign-in link is looked for by: most often, after a browser that never opened. */
const SIGN_IN_LINK = ['copy link', 'link', 'open link', 'open again', 'browser did not open', 'no browser', 'address', 'url'];

export const ENTRIES: Entry[] = [
  e('you', 'account', 'Noctorium account', 'Counts your listening, and shows what you play on Discord and Telegram.', ['sign in', 'log in', 'login', 'stats', 'listening stats', 'profile', 'discord', 'telegram']),
  // Switched here and at the top of Devices; the hosted player has no Connect at all.
  e('you', 'connect', 'Noctorium Connect', 'Whether this computer and your other devices find each other, to move the music between them.', [
    'turn off connect', 'turn on connect', 'disable connect', 'enable connect', 'devices', 'other devices', 'play on another device', 'cast', 'remote', 'multiroom',
  ], 'web'),
  e('you', 'lastfm', 'Last.fm', 'Scrobbles what you play to your Last.fm profile.', ['scrobble', 'scrobbling', 'last fm', 'lastfm'], 'web'),
  // A scrobbler's sign-in link is on the page only while its sign-in waits; found otherwise, the scrobbler is lit up.
  e('you', 'lastfm-link', 'Last.fm sign-in link', 'While Last.fm waits, the page to allow Noctorium on: to open here, or copy into any browser.', SIGN_IN_LINK, 'web', 'lastfm'),
  e('you', 'librefm', 'Libre.fm', 'Scrobbles what you play to your Libre.fm profile: the free and open Last.fm.', ['scrobble', 'scrobbling', 'libre.fm', 'libre', 'libre fm', 'librefm'], 'web'),
  e('you', 'librefm-link', 'Libre.fm sign-in link', 'While Libre.fm waits, the page to allow Noctorium on: to open here, or copy into any browser.', SIGN_IN_LINK, 'web', 'librefm'),
  e('you', 'listenbrainz', 'ListenBrainz', 'Sends what you play to ListenBrainz, with your user token.', ['scrobble', 'scrobbling', 'listen history', 'token']),

  e('look-theme', 'looks', 'Looks', 'The theme, seek bar, volume, lyrics and icons together in one click; and your own, kept, exported and imported.', ['presets', 'whole look', 'export', 'import', 'undo look', 'minimal', 'retro', 'cosy', 'cinema']),
  e('look-theme', 'theme', 'Theme', 'The colours everything is drawn in, and for the Windows ones, the whole skin.', ['dark mode', 'light mode', 'night mode', 'colors', 'colours', 'appearance', 'skin', 'windows 98', 'windows xp', 'catppuccin', 'glow', 'afterglow', 'cinder', 'velvet', 'smoke', 'black']),
  e('look-theme', 'taskbar-clock', 'Show the clock', 'The time at the right of the taskbar the 98 and XP themes draw.', ['time', 'clock', 'tray', 'taskbar']),
  e('look-theme', 'accent', 'Accent', 'The colour of the playing song, the buttons that are on, the seek bar.', ['color', 'colour', 'highlight', 'tint', 'artwork colour']),
  e('look-theme', 'animations', 'Animations', 'Pages ease in and covers lift; off makes every change instant.', ['motion', 'reduce motion', 'transitions', 'effects', 'animation']),
  e('look-theme', 'day-and-night', 'Day and night', 'A theme for the day and another for the night: with the system, or by the clock.', ['automatic theme', 'follow system', 'auto dark', 'schedule', 'sunset']),
  e('look-theme', 'own-themes', 'Your themes', 'Colours of your own, kept by name, and sent to somebody as a short code.', ['custom theme', 'custom colours', 'share theme', 'theme code', 'paste code']),
  e('look-theme', 'page-picture', 'Page picture', 'Your own picture behind the pages, with blur and darkness.', ['wallpaper', 'image', 'photo', 'backdrop', 'own background']),
  e('look-theme', 'page-motion', 'Moving scenery', 'Aurora, drift, rain, snow or stars, moving slowly behind the pages.', ['moving background', 'animated background', 'live wallpaper', 'particles', 'aurora', 'snow', 'rain', 'stars']),
  e('look-theme', 'motion-beat', 'Move with the beat', 'The moving background swells a little with the music.', ['beat', 'pulse', 'music reactive'], undefined, 'page-motion'),
  e('look-theme', 'seasons', 'Seasonal themes', 'Snow in winter, orange and purple at Halloween; your own theme comes back after.', ['holiday', 'christmas', 'halloween', 'winter', 'summer', 'festive']),
  e('look-player', 'mini-skin', 'Mini player', 'The mini player as a cassette, a turntable, a pill or a square.', ['mini player skin', 'cassette', 'turntable', 'small player']),
  e('look-now-playing', 'np-backdrop', 'Behind now playing', 'What moves behind now playing: the blurred cover, the visualiser, particles, a slow zoom or an aura.', ['backdrop', 'now playing background', 'aura', 'particles', 'zoom']),
  e('look-layout', 'typeface', 'Typeface', 'The typeface everything is written in: fifteen built in, from Inter to pixels and handwriting.', ['font', 'fonts', 'font family', 'serif', 'monospace', 'typography', 'pixel font', 'dyslexia']),
  e('look-layout', 'density', 'Density', 'Compact, comfortable or spacious: how close together rows and cards sit.', ['compact', 'spacing', 'padding', 'dense', 'spacious']),
  e('look-layout', 'queue-covers', 'Covers in the queue', 'Each song in the queue with its cover, or a plain list.', ['queue artwork', 'queue thumbnails']),
  e('look-layout', 'sidebar-order', 'Sidebar order', 'The sidebar’s pages in your own order.', ['reorder sidebar', 'sidebar position', 'move pages', 'navigation']),
  e('look-layout', 'sidebar-icons', 'Narrow sidebar', 'The sidebar as pictures only, with no names.', ['icons only', 'narrow sidebar', 'collapse sidebar', 'compact sidebar']),
  e('look-layout', 'sidebar-right', 'On the right', 'The sidebar down the right of the window.', ['sidebar right', 'right side']),
  e('look-layout', 'ui-sounds', 'Button sounds', 'Soft, retro or typewriter sounds for the buttons.', ['ui sounds', 'click sounds', 'sound effects', 'beeps']),
  e('look-layout', 'ui-sounds-volume', 'Button sounds volume', 'How loud the buttons’ sounds are.', ['click volume'], undefined, 'ui-sounds'),
  e('look-layout', 'ui-sounds-startup', 'A sound as it opens', 'A short sound each time the page opens.', ['startup sound', 'boot sound'], undefined, 'ui-sounds'),
  e('look-keys', 'keys', 'Keys', 'The keyboard shortcuts: each one changed to the keys you want, or none.', ['shortcuts', 'keyboard shortcuts', 'hotkeys', 'keybindings', 'rebind']),

  e('look-player', 'player-bar', 'Player bar', 'This page’s Centred bar, or a row of flat buttons with a slider and the time: the Toolbar, or Toolbar 2 with more buttons.', ['toolbar', 'toolbar 2', 'controls', 'transport', 'buttons', 'bottom bar', 'layout']),
  e('look-player', 'stop-button', 'Stop button', 'A Stop among the buttons of the Centred bar and Toolbar 2. The Toolbar always has one.', ['stop', 'square button']),
  e('look-player', 'seek-bar', 'Seek bar', 'How the song’s progress is drawn: Minimal, Bars, Ruler, Cassette and the rest.', ['progress bar', 'scrubber', 'timeline', 'slider', 'waveform', 'scrub']),
  e('look-player', 'volume-shape', 'Volume pop-out', 'What the speaker opens: a card, a tall slider, a dial, steps, a pill or a big number.', ['volume popup', 'volume slider', 'dial', 'knob', 'fader']),
  e('look-player', 'volume-style', 'Pop-out theme', 'Liquid glass, neon, retro, studio, paper, the cover’s colours or a terminal.', ['liquid glass', 'glass', 'neon', 'studio', 'terminal']),
  e('look-player', 'volume-opens', 'How the volume opens', 'On a click, on pointing, or always beside the speaker.', ['hover', 'inline']),
  e('look-player', 'volume-inside', 'What is in the pop-out', 'The percentage, mute, the booster, the speed and quick levels.', ['quick levels', 'percentage', 'mute button']),
  e('look-player', 'volume-scroll', 'Scroll over the speaker', 'The mouse wheel over the speaker turns it up and down.', ['wheel', 'mouse scroll']),
  e('look-player', 'volume-step', 'One notch moves it', 'How far one notch or one key press moves the volume.', ['volume step', 'increment']),
  e('look-player', 'time-display', 'The figure on the right of the seek bar', 'The song’s whole length, or the time left.', ['remaining', 'countdown', 'time left', 'duration', 'elapsed']),
  e('look-player', 'icons', 'Icons', 'The icon set every button is drawn with: Standard, Rounded, Outlined, Sharp, Filled, Two-tone or Line.', ['icon set', 'icon theme', 'icon style', 'glyphs', 'symbols', 'material']),
  e('look-player', 'like-icon', 'Like icon', 'A heart, a star or a thumb.', ['heart', 'star', 'thumb', 'favourite', 'favorite']),
  e('look-player', 'button-shape', 'Button shape', 'Round, square or plain buttons.', ['square buttons', 'round buttons', 'flat buttons']),
  e('look-player', 'button-order', 'Button order', 'Which of the tools in the Centred bar comes first.', ['reorder', 'arrange', 'move buttons']),
  e('look-player', 'settings-button', 'Settings button', 'A gear at the top beside your picture, or Settings among the pages in the sidebar and tab bar.', ['gear', 'cog', 'settings icon', 'move settings', 'where settings is', 'sidebar', 'tab bar', 'home screen']),
  e('look-player', 'home-layout', 'Home layout', 'How Home is laid out: rows of cards, short lists or big tiles.', ['home layout', 'home style', 'home design', 'layouts', 'home page look', 'compact list', 'big tiles']),
  e('look-player', 'service-badges', 'Service badge style', 'Each service’s own mark on the badges that say where a song comes from, or the letters, YTM, SC or SP, as before.', ['logo', 'logos', 'service logos', 'service icons', 'brand icons', 'provider icons', 'badge', 'badges', 'marks', 'letters', 'abbreviations', 'youtube logo', 'spotify logo', 'soundcloud logo', 'simple icons']),
  e('look-player', 'app-icon', 'App icon', 'Noctorium’s own icon on this tab and the desktop shells’ windows: the new purple drawing, or the classic winged one.', ['app icon', 'window icon', 'tab icon', 'favicon', 'old icon', 'classic icon', 'new icon', 'change icon', 'icon changer']),

  e('look-now-playing', 'now-playing-layout', 'Now playing layout', 'The record beside the queue, or the Playlist: a cover panel, the queue as a table, an info bar.', ['now playing screen', 'playlist view', 'full screen', 'table view', 'album art', 'layout']),
  e('look-now-playing', 'visualiser', 'Visualiser', 'Bars, a wave, a mirror, dots, a ring or a level meter, from the real sound; or none.', ['visualizer', 'spectrum', 'analyser', 'analyzer', 'level meter', 'vu meter', 'equaliser bars', 'equalizer bars']),
  e('look-now-playing', 'queue-columns', 'Queue columns', 'Which columns the Playlist layout’s table has, and in what order.', ['columns', 'table', 'fields', 'track number', 'duration column']),
  e('look-now-playing', 'status-bar', 'Status bar', 'Under the Playlist layout: the stream’s format, and how far into the queue it is.', ['status', 'format', 'bitrate', 'codec', 'sample rate']),
  e('look-now-playing', 'lyrics-font', 'Lyrics typeface', 'The lyrics in a typeface of their own.', ['lyrics font', 'serif lyrics']),
  e('look-now-playing', 'lyrics-size', 'Lyrics size', 'How large the lyrics are.', ['bigger lyrics', 'text size']),
  e('look-now-playing', 'lyrics-spacing', 'Line spacing', 'How wide apart the lyrics’ lines are.', ['lyrics spacing', 'gap']),
  e('look-now-playing', 'lyrics-highlight', 'The line being sung', 'In colour, on a pill, or a size up.', ['highlight line', 'active line']),
  e('look-now-playing', 'lyrics-glow', 'Lyrics light', 'A soft light round the line being sung.', ['shine']),

  e('listening-playback', 'speed', 'Speed', 'Slower or faster, keeping the pitch.', ['tempo', 'faster', 'slower', 'playback rate', 'pitch'], 'web'),
  e('listening-playback', 'autoplay', 'Keep playing when the queue runs out', 'Songs like the last one, as its own service would carry on.', ['autoplay', 'auto play', 'radio', 'endless', 'continue', 'keep playing']),
  e('listening-playback', 'autoplay-from', 'Autoplay draws from', 'The last song’s own service, or YouTube Music’s radio after every song.', ['radio source', 'recommendations', 'autoplay source'], 'web'),
  e('listening-playback', 'avoid-recent', 'Autoplay skips songs played lately', 'So it does not bring back what was just heard.', ['repeats', 'played recently', 'duplicates'], 'web'),
  e('listening-playback', 'home-play', 'Playing a song from Home or a search', 'Autoplay after it, as a radio from it, or the rest of its shelf or results.', ['home', 'search', 'search results', 'shelf', 'start radio', 'tap a song', 'autoplay from home', 'autoplay from search']),
  e('listening-playback', 'keep-queue', 'Keep the queue between launches', 'Noctorium puts it back where it was left when it starts again.', ['remember queue', 'restore', 'resume', 'session'], 'web'),
  e('listening-playback', 'radio-mix', 'Radio: your songs or new ones', 'How much of a radio is songs you already play and like.', ['radio', 'mood', 'mix', 'familiar', 'new', 'discover']),
  e('listening-playback', 'voice-down', 'Voice down', 'For singing along: the voice taken down on most songs.', ['karaoke', 'sing', 'vocals', 'remove voice', 'instrumental']),
  e('listening-playback', 'crossfade', 'Crossfade', 'Each song fades into the next instead of stopping first.', ['crossfade', 'fade', 'blend', 'mix', 'transition', 'gap']),
  e('listening-playback', 'sleep-fade', 'The sleep timer fades out', 'Over its last seconds, rather than stopping at once.', ['sleep timer', 'fade out', 'bedtime', 'fade'], 'web'),
  e('listening-playback', 'lyrics', 'Lyrics from', 'Every source is still asked; this one is shown first when it has them.', ['words', 'karaoke', 'synced lyrics', 'lrclib', 'genius', 'musixmatch']),

  e('listening-sound', 'booster', 'Volume booster', 'Louder than full, from 100% to 1000%, behind a limiter.', ['louder', 'volume boost', 'boost', 'amplify', 'amplifier', 'loudness', 'gain', 'too quiet']),
  e('listening-sound', 'skip-non-music', 'Skip what is not the music in YouTube videos', 'Intros, outros, sponsor reads and talking, as SponsorBlock marks them.', ['sponsorblock', 'sponsor', 'intro', 'outro', 'skip talking'], 'web'),
  e('listening-engine', 'noctorium-engine', 'Engine', 'The original engine (yt-dlp) or Noctorium’s own, which finds songs faster.', ['engine', 'yt-dlp', 'faster', 'extractor', 'noctorium engine', 'default engine'], 'web'),
  e('listening-engine', 'noctorium-player', 'Player', 'The standard player (mpv) or Noctorium’s own, which is new.', ['player', 'mpv', 'noctorium player', 'own player'], 'web'),
  e('listening-engine', 'song-cache', 'Keep songs as they play', 'Each song kept on the computer once loaded, to play again at once and offline.', ['cache', 'offline', 'keep', 'storage'], 'web'),
  e('listening-engine', 'song-cache-size', 'Song cache holds at most', 'The most the kept songs take before the oldest make room; or empty it.', ['cache size', 'storage', 'space', 'empty cache', 'clear cache'], 'web'),
  e('listening-engine', 'engine-hosted', 'Engine and song cache', 'Here YouTube plays in its own player, so the engine and the song cache are in the Noctorium apps.', ['engine', 'cache', 'offline'], 'hosted'),

  e('listening-search', 'hybrid-search', 'A search of every service asks', 'Which services a search of all of them asks.', ['search all', 'every service', 'hybrid', 'search sources'], 'web'),
  e('listening-search', 'bangs', 'Bangs', 'Start or end a search with !ytm, !sc and the rest to search one service.', ['bang', 'search shortcut', 'prefix', '!sc', '!ytm', 'search operator']),

  e('services', 'services-hosted', 'YouTube Music and SoundCloud', 'Both play here without signing in; your own accounts need Noctorium on a computer or phone.', ['sign in', 'log in', 'login', 'account', 'youtube', 'soundcloud'], 'hosted'),
  e('services', 'youtube', 'YouTube Music', 'Signed in with the desktop app’s sign-in, your phone, or cookies.', ['google', 'sign in', 'log in', 'login', 'youtube account', 'cookies', 'channel'], 'web'),
  e('services', 'soundcloud', 'SoundCloud', 'Signed in with the desktop app’s sign-in or cookies, and your profile name.', ['sign in', 'log in', 'login', 'soundcloud account', 'cookies', 'profile'], 'web'),
  e('services', 'spotify', 'Spotify', 'Your Spotify library, likes and search; with Premium, its songs on Spotify.', ['sign in', 'connect spotify', 'premium', 'spotify account'], 'web'),
  e('services', 'spotify-playback', 'Spotify songs play', 'In your Spotify app, or matched on YouTube Music.', ['play on spotify', 'premium', 'spotify connect'], 'web'),
  e('services', 'spotify-device', 'Spotify plays on', 'Which device your Spotify plays on.', ['speaker', 'device', 'spotify connect'], 'web'),
  // Spotify for the listeners its sign-in turns away: found by what they would look for, Premium and all.
  e('services', 'spotify-public', 'Public Spotify playlists', 'Public Spotify playlists followed by their links, with no sign-in, kept in step with Spotify.', [
    'spotify public playlist', 'public playlist', 'follow a playlist', 'playlist link', 'spotify link', 'without premium', 'no premium', 'without signing in', 'no sign in',
  ], 'web'),
  e('services', 'spotify-import', 'Import Spotify’s data download', 'Your Spotify playlists and Liked Songs, from the file Spotify sends you, as playlists here.', [
    'import spotify', 'spotify data', 'my_spotify_data', 'liked songs', 'download your data', 'spotify export', 'account data', 'zip', 'without premium', 'transfer playlists',
  ], 'web'),
  e('services', 'bandcamp', 'Bandcamp collection', 'What you bought there and your wishlist, in the library.', ['collection', 'fan', 'purchases', 'wishlist', 'bandcamp account'], 'web'),
  e('services', 'bandcamp-genres', 'Bandcamp on Home', 'A row of Bandcamp’s best-sellers for each genre picked.', ['genres', 'best sellers', 'bestsellers'], 'web'),
  e('services', 'vk', 'VK Music', 'Through a signed-in browser’s vk.ru session.', ['vkontakte', 'vk', 'sign in', 'login'], 'web'),
  e('services', 'apple-music', 'Apple Music', 'Signed in with a browser’s media-user-token cookie, for your library and Home.', ['apple', 'applemusic', 'itunes', 'sign in', 'login', 'cookie', 'media-user-token', 'token'], 'web'),
  e('services', 'apple-music-token', 'Apple Music developer token', 'A MusicKit developer token of your own, in place of the web player’s.', ['developer token', 'musickit', 'jwt'], 'web'),
  e('services', 'deezer', 'Deezer profile', 'A public Deezer profile’s playlists, loved tracks and albums, in the library.', ['deezer', 'profile', 'flow', 'loved tracks'], 'web'),
  e('services', 'tidal', 'Tidal', 'Signed in on Tidal’s own page, through a Tidal app of your own: its client id and secret.', ['tidal', 'sign in', 'login', 'connect tidal', 'client id', 'client secret', 'tidal app', 'developer'], 'web'),
  e('services', 'tidal-redirect', 'Tidal redirect address', 'The address to register among your Tidal app’s redirect URIs, to copy.', ['redirect uri', 'redirect url', 'callback', 'loopback'], 'web'),
  e('services', 'links-in-search', 'Play links pasted into Search at once', 'A music link plays as soon as it is pasted, with no Enter and no Link page.', ['paste link', 'link in search', 'url', 'links page']),
  e('services', 'youtube-history', 'Add what plays here to your YouTube history', 'So YouTube Music’s own recommendations follow it.', ['watch history', 'history', 'recommendations'], 'web'),

  e('device', 'downloads-folder', 'Downloads are saved to', 'A folder on the computer running Noctorium.', ['download location', 'save to', 'folder', 'path', 'offline'], 'web'),
  e('device', 'discord', 'Show what is playing on Discord', 'From the computer running Noctorium, when Discord is open there.', ['rich presence', 'discord status', 'activity'], 'web'),
  e('device', 'library-save', 'Save your library as a file', 'Your likes, playlists, pins and settings, to keep or open in another browser.', ['export', 'backup', 'download library', 'file'], 'hosted'),
  e('device', 'library-open', 'Open a saved library', 'Replaces what is here with what the file holds.', ['import', 'restore', 'upload', 'file'], 'hosted'),
  e('device', 'forget', 'Forget everything', 'Every like, playlist and setting this browser keeps for Noctorium.', ['reset', 'clear data', 'delete everything', 'privacy', 'erase'], 'hosted'),

  e('about', 'about', 'About Noctorium', 'The version, updates and where the source is.', ['version', 'update', 'updates', 'diagnostics', 'licence', 'license', 'source code', 'github']),
];

/** The settings of this build. */
export function entriesFor(hosted: boolean): Entry[] {
  return ENTRIES.filter((entry) => entry.only == null || entry.only === (hosted ? 'hosted' : 'web'));
}

/** The pages of this build that have any of its settings. */
export function pagesFor(hosted: boolean): Page[] {
  const entries = entriesFor(hosted);
  return PAGES.filter((page) => entries.some((entry) => entry.page === page.id));
}
