import { Download, Headphones, Home as HomeIcon, Library as LibraryIcon, ListMusic, MonitorSpeaker, Search as SearchIcon, Settings as SettingsIcon } from './icons';
import { HOSTED } from './mode';

/** The sidebar's pages, in the order they have always had; Settings > Typeface and layout puts them in the listener's. */
const allPages = [
  ['home', 'Home', HomeIcon],
  ['search', 'Search', SearchIcon],
  ['library', 'Library', LibraryIcon],
  ['queue', 'Queue', ListMusic],
  ['downloads', 'Downloads', Download],
  ['together', 'Together', Headphones],
  ['devices', 'Devices', MonitorSpeaker],
  ['settings', 'Settings', SettingsIcon],
] as const;

/** What only a Noctorium on a computer has: files kept on it, and its speakers and Connect. */
export const pages = HOSTED ? allPages.filter(([id]) => id !== 'downloads' && id !== 'devices') : allPages;