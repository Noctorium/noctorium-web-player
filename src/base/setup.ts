/**
 * The first-time setup, as Noctorium-Base's SetupStep has it: the same steps in the same words on every Noctorium.
 * Shown once -- on a first start, until it is finished or skipped -- by the settings' setupDone.
 */
export type SetupStep = 'WELCOME' | 'RESTORE' | 'LOOK' | 'TASTE' | 'BRING' | 'SOUND' | 'SEARCH' | 'DONE';

export const SETUP_STEPS: { step: SetupStep; title: string; about: string }[] = [
  {
    step: 'WELCOME',
    title: 'Welcome to Noctorium',
    about: 'YouTube Music, SoundCloud, Spotify, Bandcamp and more, in one player. Tell it what you like and it starts playing — or skip all of this, and choose later in Settings.',
  },
  { step: 'RESTORE', title: 'Used Noctorium before?', about: 'Sign in to your Noctorium account and your likes, playlists and looks come back from your other devices.' },
  { step: 'LOOK', title: 'Pick a look', about: 'A theme to start with. There are many more in Settings, and an accent of your own.' },
  { step: 'TASTE', title: 'What do you like?', about: 'Tap a few moods and search for artists you love. Your first mix and Home are made from them.' },
  {
    step: 'BRING',
    title: 'Bring your music',
    about: 'Your playlists from elsewhere: a Spotify data download, a playlist link, or your YouTube Music and SoundCloud accounts.',
  },
  { step: 'SOUND', title: 'Sound and data', about: 'How good songs sound, against how much data they use. Change it any time in Settings.' },
  {
    step: 'SEARCH',
    title: 'Where to search',
    about: 'Which services a search asks. A bang at the start or end — !ytm, !sc, !sp — sends one search to one service.',
  },
  { step: 'DONE', title: 'You’re all set', about: 'Your first mix is ready. Search for anything, or paste a link from YouTube, SoundCloud, Spotify or TikTok.' },
];

/** The quick way through: a look, your taste, and listening. */
export const SETUP_QUICK: SetupStep[] = ['WELCOME', 'LOOK', 'TASTE', 'DONE'];

/**
 * The steps on the quick way or the whole one. The hosted player keeps nothing but this browser's own things, so it
 * has no music to bring in and no sound to trade for data: those two steps are left out there.
 */
export function setupPath(quick: boolean, hosted: boolean): SetupStep[] {
  const steps = quick ? SETUP_QUICK : SETUP_STEPS.map((s) => s.step);
  return hosted ? steps.filter((s) => s !== 'BRING' && s !== 'SOUND') : steps;
}

/** The themes the setup offers, by the names settings keep them under. */
export const SETUP_THEMES = ['NOCTORIUM_NIGHT', 'NOCTORIUM_DUSK', 'NOCTORIUM_DAY', 'CATPPUCCIN_MOCHA', 'TOKYO_NIGHT', 'ROSE_PINE', 'NORD', 'DRACULA'];

/** Where searches go: every service at once, or one of the two that need nothing set up. */
export const SETUP_SEARCH_MODES: [string, string][] = [['HYBRID', 'Every service at once'], ['YOUTUBE_MUSIC', 'YouTube Music'], ['SOUNDCLOUD', 'SoundCloud']];

/** Base's SoundPreset: each sets the data saver, the song cache and crossfade together. */
export const SOUND_PRESETS: [string, string, string][] = [
  ['BEST', 'Best sound', 'The best audio every service offers, everywhere.'],
  ['BALANCED', 'Balanced', 'The best on Wi-Fi, smaller on mobile data, and songs that blend into each other.'],
  ['SAVE_DATA', 'Save data', 'Smaller audio everywhere. Songs you play again come from this device, not the internet.'],
];

/** Artists enough for the first mix to have something to go on; fewer is fine, none is fine. */
export const ARTISTS_WANTED = 3;

/** "Step 2 of 4". */
export function setupProgress(index: number, of: number): string {
  return `Step ${index + 1} of ${of}`;
}
