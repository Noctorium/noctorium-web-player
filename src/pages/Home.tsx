import { Disc3, Radio, RefreshCw, Settings as SettingsIcon } from '../icons';
import { MOODS } from '../radio';
import { send, usePart } from '../live';
import { cls } from '../util';
import { Empty } from '../components/Common';
import { PlaylistCard, Shelf, TrackCard } from '../components/Cards';
import { go } from '../router';
import { HOSTED } from '../mode';
import { HostedWelcome } from '../hosted/Welcome';
import { yearSeason } from './Year';
import { YouMenu } from './Account';
import { closeNowPlaying } from '../ui';

/**
 * Which service's rows Home shows, by core's names for them. Bandcamp, Spotify, VK, Apple Music, Deezer and Tidal are
 * read by Noctorium, so the hosted player has only the two.
 */
const filters = HOSTED
  ? [['all', 'Both services'], ['youtube_music', 'YouTube Music'], ['soundcloud', 'SoundCloud']]
  : [
    ['all', 'All services'], ['youtube_music', 'YouTube Music'], ['soundcloud', 'SoundCloud'], ['bandcamp', 'Bandcamp'],
    ['spotify', 'Spotify'], ['vk', 'VK Music'], ['apple_music', 'Apple Music'], ['deezer', 'Deezer'], ['tidal', 'Tidal'],
  ];

/** As Noctorium greets, by the hour. */
function greeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour <= 11) return 'Good morning';
  if (hour >= 12 && hour <= 17) return 'Good afternoon';
  if (hour >= 18 && hour <= 22) return 'Good evening';
  return 'Still up';
}

export function Home() {
  const home = usePart('home');
  const settings = usePart('settings');
  const queue = usePart('queue');
  const signedIn = settings?.youtube.status === 'connected' || settings?.soundcloud.status === 'connected' ||
    settings?.spotifyConnected || !!settings?.vk?.connected || !!settings?.bandcamp?.username ||
    !!settings?.appleMusic?.connected || !!settings?.deezer?.found || !!settings?.tidal?.connected;
  // Laid out as Noctorium's desktop app: the greeting, the chips, Settings, Your year and the picture on one row.
  if (settings?.desktopApp) return <DesktopHome />;
  return (
    <div className={`home home-${settings?.homeLayout ?? 'CLASSIC'}`}>
      <h1 className="page-title">{greeting()}</h1>
      <div className="chips">
        {filters.map(([id, label]) => (
          <button key={id} className={cls('chip', home?.filter === id && 'on')} onClick={() => send('filter', { filter: id })}>{label}</button>
        ))}
        <button className="chip" aria-label="Refresh" onClick={() => send('refreshHome')}><RefreshCw size={14} /></button>
      </div>
      {/* A radio for each mood, and the radio playing named after them. */}
      <div className="chips moods">
        {MOODS.map((mood) => (
          <button key={mood.id} className={cls('chip', queue?.radio === `${mood.label} radio` && 'on')} onClick={() => send('moodRadio', { mood: mood.id })}>
            <Radio size={14} /> {mood.label}
          </button>
        ))}
        {queue?.radio && <span className="moods-now">Playing {queue.radio}</span>}
        {yearSeason() && <button className="chip on" onClick={() => go('/year')}>Your year</button>}
      </div>
      {HOSTED && <HostedWelcome />}
      {!HOSTED && !signedIn && settings && (
        <div className="banner">
          <span>Sign in to YouTube Music or SoundCloud to see your own playlists, likes and mixes here.</span>
          <button className="button small primary" style={{ marginLeft: 'auto' }} onClick={() => go('/settings')}>Sign in</button>
        </div>
      )}
      <Shelves />
    </div>
  );
}

/** Home as Noctorium's desktop app draws it. */
function DesktopHome() {
  const home = usePart('home');
  const settings = usePart('settings');
  const queue = usePart('queue');
  return (
    <div className={`home home-${settings?.homeLayout ?? 'CLASSIC'}`}>
      <div className="desktop-home-head">
        <h1 className="page-title">{greeting()}</h1>
        <div className="chips">
          {filters.map(([id, label]) => (
            <button key={id} className={cls('chip', home?.filter === id && 'on')} onClick={() => send('filter', { filter: id })}>{id === 'all' ? 'All' : label}</button>
          ))}
        </div>
        <span className="desktop-home-you">
          {(settings?.settingsButton ?? 'home') === 'home' && (
            <button className="round-button" aria-label="Settings" onClick={() => { closeNowPlaying(); go('/settings'); }}><SettingsIcon size={20} /></button>
          )}
          {yearSeason() && <button className="button small" onClick={() => go('/year')}>Your year</button>}
          <YouMenu size={36} />
        </span>
      </div>
      <div className="chips moods">
        {MOODS.map((mood) => (
          <button key={mood.id} className={cls('chip', queue?.radio === `${mood.label} radio` && 'on')} onClick={() => send('moodRadio', { mood: mood.id })}>
            <Radio size={14} /> {mood.label}
          </button>
        ))}
        {queue?.radio && <span className="moods-now">Playing {queue.radio}</span>}
      </div>
      <Shelves />
    </div>
  );
}

/** What the listener kept, what they played last, then the services' rows. */
function Shelves() {
  const home = usePart('home');
  return (
    <>
      {home?.pinned.length ? <Shelf title="Pinned" subtitle="Kept here by you">{home.pinned.map((t) => <TrackCard key={t.key} track={t} list={home.pinned} origin="HOME" />)}</Shelf> : null}
      {home?.recent.length ? <Shelf title="Jump back in" subtitle="Where you left off">{home.recent.map((t) => <TrackCard key={t.key} track={t} list={home.recent} origin="HOME" />)}</Shelf> : null}
      {home?.sections.map((section) => (
        <Shelf key={section.id} title={section.title} subtitle={section.subtitle}>
          {section.tracks.map((t) => <TrackCard key={t.key} track={t} list={section.tracks} origin="HOME" />)}
          {section.playlists.map((p) => <PlaylistCard key={p.key} playlist={p} />)}
        </Shelf>
      ))}
      {home && !home.sections.length && (home.loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: 18, marginTop: 30 }}>
          {Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton" style={{ aspectRatio: '1' }} />)}
        </div>
      ) : (
        <Empty icon={<Disc3 size={44} />} title="Nothing here yet">{home.error ?? (HOSTED ? 'Search for something to play.' : 'Search for something to play, or sign in to see your own music.')}</Empty>
      ))}
    </>
  );
}
