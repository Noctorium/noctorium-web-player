import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Disc3, Headphones, Heart, Home as HomeIcon, Library as LibraryIcon, ListMusic, Mic2, Pause, Play, Radio, Repeat, Repeat1,
  Search as SearchIcon, Settings as SettingsIcon, Shuffle, SkipBack, SkipForward,
} from '../icons';
import { live, send, useLive, usePart } from '../live';
import { HOSTED } from '../mode';
import { onAccent } from '../base/contrast';
import { SETUP_THEMES } from '../base/setup';
import { MOODS } from '../radio';
import { activeLine, lyricsShown } from '../remote/remoteLogic';
import { NoctoriumMark } from '../components/Mark';
import type { Playback, Playlist, Track } from '../types';
import { bigArtwork, cls, formatTime, isArtist, isLiked } from '../util';
import { focusFirst, focusOn, moveFocus } from './focus';
import { pressed } from './keys';
import { Card, Code, Cover, Keyboard, Pill, Row, Song, usePosition, useSome } from './pieces';
import { Languages, Start, SystemSettings, useSystem, Wifi } from './System';
import { t, useLanguage } from './words';

type PageId = 'now' | 'home' | 'search' | 'library' | 'queue' | 'radio' | 'together' | 'settings';
/** A list opened from a card, over the page it was on: a service's playlist or artist by its key, or one of the listener's own. */
type Opened = { key: string } | { local: string };

const YouTubeStage = HOSTED ? lazy(() => import('./Stage')) : null;
const isYouTube = (track?: Track) => track?.provider === 'YOUTUBE_MUSIC' || track?.provider === 'YOUTUBE_VIDEO';

const PAGES: { id: PageId; label: () => string; icon: ReactNode }[] = [
  { id: 'now', label: () => t('Now playing'), icon: <Disc3 /> },
  { id: 'home', label: () => t('Home'), icon: <HomeIcon /> },
  { id: 'search', label: () => t('Search'), icon: <SearchIcon /> },
  { id: 'library', label: () => t('Library'), icon: <LibraryIcon /> },
  { id: 'queue', label: () => t('Queue'), icon: <ListMusic /> },
  { id: 'radio', label: () => t('Radio'), icon: <Radio /> },
  { id: 'together', label: () => t('Listen together'), icon: <Headphones /> },
  { id: 'settings', label: () => t('Settings'), icon: <SettingsIcon /> },
];

/** The theme's colours on the page. */
function useTheme() {
  const c = usePart('settings')?.colours;
  useLayoutEffect(() => {
    if (!c) return;
    const set = (name: string, value: string) => document.documentElement.style.setProperty(name, value);
    set('--page', c.background);
    set('--raised', c.card);
    set('--ink', c.text);
    set('--quiet', c.subtext);
    set('--accent', c.accent);
    set('--on-accent', c.onAccent ?? onAccent(c.accent));
    set('--soft', c.light ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.1)');
  }, [c]);
}

/**
 * The remote, for every screen: the arrows move, OK presses, Back is [back]'s, and the player's own keys always work.
 * And the focus is never nowhere: on a new page it goes to the button the page starts on as soon as that is there.
 */
function useRemote(back: () => void, screen: string) {
  const waiting = useRef(true);
  const goBack = useRef(back);
  goBack.current = back;
  useEffect(() => { waiting.current = true; }, [screen]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const press = pressed(e, !!document.querySelector('[data-typing]'));
      if (!press || e.ctrlKey || e.altKey || e.metaKey) return;
      if (press.act !== 'ok') e.preventDefault();
      waiting.current = false;
      if (press.move) { moveFocus(press.move); return; }
      const playback = live.state.playback;
      const seek = (by: number) => playback?.track && send('seek', { positionMs: Math.min(Math.max(0, playback.positionMs + performance.now() - live.playbackAt + by), playback.durationMs - 500) });
      const playing = playback?.status === 'playing';
      switch (press.act) {
        case 'ok': if (!document.activeElement || document.activeElement === document.body) focusFirst(); break;
        case 'back': goBack.current(); break;
        case 'toggle': send('toggle'); break;
        case 'play': if (!playing) send('toggle'); break;
        case 'pause': case 'stop': if (playing) send('toggle'); break;
        case 'next': send('next'); break;
        case 'previous': send('previous'); break;
        case 'forward': seek(10_000); break;
        case 'rewind': seek(-10_000); break;
        // A TV turns itself up and down; on Noctorium TV OS the keys come here.
        case 'louder': if (!HOSTED && playback) send('volume', { value: Math.min(1, playback.volume + 0.05) }); break;
        case 'quieter': if (!HOSTED && playback) send('volume', { value: Math.max(0, playback.volume - 0.05) }); break;
        case 'mute': if (!HOSTED) send('mute'); break;
      }
    };
    const settle = () => {
      const lost = !document.activeElement || document.activeElement === document.body || document.activeElement.tagName === 'IFRAME';
      if (lost) waiting.current = true;
      if (!waiting.current) return;
      focusFirst();
      // A list may still be on its way: until its first line is there, or a key is pressed, that is where to go.
      if (document.querySelector('.page button[data-first]:not(:disabled)')) waiting.current = false;
    };
    // YouTube's page taking the focus: taken back at once, or the arrows would go to it.
    const away = () => window.setTimeout(settle, 0);
    const watch = new MutationObserver(settle);
    watch.observe(document.getElementById('root')!, { childList: true, subtree: true });
    window.addEventListener('keydown', key);
    window.addEventListener('blur', away);
    settle();
    return () => { watch.disconnect(); window.removeEventListener('keydown', key); window.removeEventListener('blur', away); };
  }, []);
}

export function Tv() {
  useTheme();
  useLanguage();
  const system = useSystem();
  const settings = usePart('settings');
  const connection = useLive((l) => l.connection);
  const track = usePart('playback')?.track;
  const [trying, setTrying] = useState(false);
  const [page, setPage] = useState<PageId>('home');
  const [opened, setOpened] = useState<Opened[]>([]);
  /** Which of the page's buttons each opened list was opened from, to come back to. */
  const from = useRef<number[]>([]);
  const list = opened[opened.length - 1];
  const starting = !!system?.live && !trying;
  const setup = settings?.setupDone === false;

  const go = useCallback((to: PageId) => { from.current = []; setOpened([]); setPage(to); }, []);
  const open = useCallback((what: Opened) => {
    from.current.push(Array.from(document.querySelectorAll('.page button')).indexOf(document.activeElement as HTMLButtonElement));
    if ('key' in what) send('openPlaylist', { key: what.key });
    else send('openLocal', { id: what.local });
    setOpened((now) => [...now, what]);
  }, []);
  const openArtist = useCallback((of: Track) => {
    const name = of.artists[0]?.name ?? of.artistLine;
    from.current.push(-1);
    send('openArtist', { provider: of.provider, name, id: of.artists[0]?.id ?? '', sourceUrl: of.sourceUrl });
    setOpened((now) => [...now, { key: `${of.provider}:artist-named:${name.trim()}` }]);
  }, []);

  const back = () => {
    // The app around this page, on a Samsung TV, closes itself: Back on the first page leaves an app there.
    const leave = () => { if (window.parent !== window) window.parent.postMessage({ noctorium: 'exit' }, '*'); };
    if (starting || setup) return leave();
    if (list) {
      const under = opened[opened.length - 2];
      if (under && 'key' in under) send('openPlaylist', { key: under.key });
      setOpened(opened.slice(0, -1));
      const at = from.current.pop() ?? -1;
      requestAnimationFrame(() => focusOn(document.querySelectorAll<HTMLElement>('.page button')[at]));
    } else if (page !== 'home') go('home');
    else leave();
  };
  const screen = starting ? 'start' : setup ? 'setup' : list ? JSON.stringify(list) : page;
  useRemote(back, screen);

  if (starting) return <Start system={system!} tryIt={() => setTrying(true)} />;
  if (!settings) {
    return (
      <div className="gate"><NoctoriumMark /><h1>Noctorium</h1>
        <p>{connection === 'unauthorised' ? t('This page needs the link with the key.') : t('Starting…')}</p></div>
    );
  }
  if (setup) return <><Setup /><Notices /></>;
  const played = () => go('now');
  return (
    <div className="tv">
      <nav className="side" aria-label={t('Pages')}>
        <div className="brand"><NoctoriumMark /> Noctorium</div>
        {PAGES.filter(({ id }) => (id !== 'now' || track) && (id !== 'radio' || !HOSTED)).map(({ id, label, icon }) => (
          <button type="button" key={id} className={cls(page === id && 'on')} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>{icon}<span>{label()}</span></button>
        ))}
        <span className="grow" />
        {track && !(page === 'now' && !list) && <NowAtSide />}
      </nav>
      <main className={cls('page', `page-${list ? 'list' : page}`)} key={screen}>
        {list ? <ListPage opened={list} open={open} played={played} />
          : page === 'now' ? <NowPlaying go={go} openArtist={openArtist} />
            : page === 'home' ? <Home open={open} played={played} />
              : page === 'search' ? <Search open={open} openArtist={openArtist} played={played} />
                : page === 'library' ? <Library open={open} played={played} />
                  : page === 'queue' ? <Queue played={played} />
                    : page === 'radio' ? <Stations played={played} />
                      : page === 'together' ? <Together go={go} />
                        : <Settings />}
      </main>
      <Notices />
      {YouTubeStage && <Suspense fallback={null}><YouTubeStage page={screen} /></Suspense>}
    </div>
  );
}

function Notices() {
  const notices = useLive((l) => l.notices);
  return <div className="notices" aria-live="polite">{notices.map((n) => <div key={n.id} className={cls('notice', n.tone)}>{n.text}</div>)}</div>;
}

const Note = ({ children }: { children: ReactNode }) => <p className="note">{children}</p>;

function statusLine(playback: Playback): string {
  switch (playback.status) {
    case 'playing': return t('Playing');
    case 'paused': return t('Paused');
    case 'resolving': return t('Loading…');
    case 'error': return t('Couldn’t play');
    default: return t('Stopped');
  }
}

/** What is playing, at the foot of the side's list; for a YouTube song in the hosted player, YouTube's own picture. */
function NowAtSide() {
  const playback = usePart('playback')!;
  const video = HOSTED && isYouTube(playback.track);
  return (
    <div className="at-side">
      {video && playback.status !== 'idle' && <div className="yt-corner" />}
      <b>{playback.track!.title}</b><small>{statusLine(playback)}</small>
    </div>
  );
}

const songs = (n: number) => (n === 1 ? t('1 song') : t('{0} songs', n));

function PlaylistCards({ playlists, open }: { playlists: Playlist[]; open: (what: Opened) => void }) {
  return <>{playlists.map((p) => <Card key={p.key} url={p.artworkUrl} title={p.title} subtitle={p.ownerName ?? (p.trackCount ? songs(p.trackCount) : undefined)} round={isArtist(p)} onClick={() => open({ key: p.key })} />)}</>;
}

function TrackCards({ tracks, origin, played }: { tracks: Track[]; origin: string; played: () => void }) {
  return <>{tracks.slice(0, 30).map((track) => <Card key={track.key} url={track.artworkUrl} title={track.title} subtitle={track.artistLine} onClick={() => { send('play', { track, list: tracks, origin }); played(); }} />)}</>;
}

interface Going { open: (what: Opened) => void; played: () => void }

function Moods({ played }: { played: () => void }) {
  const said: Record<string, string> = { FOCUS: t('Focus'), GYM: t('Gym'), CHILL: t('Chill'), PARTY: t('Party'), SLEEP: t('Sleep'), SAD: t('Sad'), HAPPY: t('Happy') };
  return <div className="row pills">{MOODS.map((m) => <Pill key={m.id} plain onClick={() => { send('moodRadio', { mood: m.id }); played(); }}>{said[m.id] ?? m.label}</Pill>)}</div>;
}

function Home({ open, played }: Going) {
  const home = usePart('home');
  const offline = useSystem()?.online === false;
  const some = useSome(8);
  const rows = home ? home.sections.filter((s) => s.tracks.length || s.playlists.length) : [];
  return (
    <>
      <h1>{t('Home')}</h1>
      <Moods played={played} />
      {!!home?.pinned.length && <Row title={t('Pinned')}><TrackCards tracks={home.pinned} origin="HOME" played={played} /></Row>}
      {!!home?.recent.length && <Row title={t('Jump back in')}><TrackCards tracks={home.recent} origin="HOME" played={played} /></Row>}
      {rows.slice(0, some.count).map((s, i) => (
        <div key={s.id} onFocus={() => some.near(i + 16)}>
          <Row title={s.title} subtitle={s.subtitle}><TrackCards tracks={s.tracks} origin="HOME" played={played} /><PlaylistCards playlists={s.playlists.slice(0, 30)} open={open} /></Row>
        </div>
      ))}
      {!rows.length && <Note>{!home || home.loading ? t('Loading Home…') : offline ? t('No internet yet. Home fills itself once there is.') : home.error ?? t('Nothing here yet. Search for something to play.')}</Note>}
    </>
  );
}

function Library({ open, played }: Going) {
  const library = usePart('library');
  const recent = usePart('home')?.recent;
  useEffect(() => { if (library && !library.loaded && !library.loading) send('refreshLibrary'); }, [library?.loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const own = (library?.local ?? []).filter((p) => p.tracks.length || p.smart);
  const empty = !own.length && !library?.playlists.length && !recent?.length;
  return (
    <>
      <h1>{t('Library')}</h1>
      {empty && <Note>{library?.loading ? t('Loading…') : t('Nothing here yet: songs you play, and your playlists, show here.')}</Note>}
      {!!own.length && <Row title={t('Your playlists')}>{own.map((p) => <Card key={p.id} url={p.artworkUrl ?? p.tracks[0]?.artworkUrl} title={p.title} subtitle={songs(p.tracks.length)} onClick={() => open({ local: p.id })} />)}</Row>}
      {!!library?.playlists.length && (
        <section className="shelf"><h2>{t('Playlists')}</h2><div className="grid"><PlaylistCards playlists={library.playlists} open={open} /></div></section>
      )}
      {!!recent?.length && <Row title={t('Recently played')}><TrackCards tracks={recent} origin="LIBRARY" played={played} /></Row>}
    </>
  );
}

function ListPage({ opened, open, played }: Going & { opened: Opened }) {
  const library = usePart('library');
  const some = useSome();
  const local = 'local' in opened ? library?.local.find((p) => p.id === opened.local) : undefined;
  // What is open may still be the last list for a moment, while this one is on its way.
  const service = 'key' in opened && library?.open?.key === opened.key ? library.open : undefined;
  const title = local?.title ?? service?.title;
  const tracks = local?.tracks ?? service?.tracks ?? [];
  const loading = 'key' in opened && (!service || library?.openLoading);
  const play = (startAt?: string, shuffle?: boolean) => {
    if ('local' in opened) send('playLocal', { id: opened.local, startAt, shuffle });
    else send('playPlaylist', { key: opened.key, startAt, shuffle });
    played();
  };
  return (
    <>
      <h1>{title ?? t('Loading…')}</h1>
      <p className="quiet">{[service?.ownerName, tracks.length ? songs(tracks.length) : ''].filter(Boolean).join(' · ')}</p>
      {!!tracks.length && <div className="pills"><Pill first onClick={() => play()}><Play size={20} /> {t('Play')}</Pill><Pill plain onClick={() => play(undefined, true)}><Shuffle size={20} /> {t('Shuffle')}</Pill></div>}
      {library?.openError && !tracks.length && !local ? <Note>{library.openError}</Note> : !tracks.length && <Note>{loading ? t('Loading…') : t('No songs in this playlist could be read.')}</Note>}
      {tracks.slice(0, some.count).map((track, i) => <Song key={`${i}:${track.key}`} number={String(i + 1)} track={track} onFocus={() => some.near(i)} onClick={() => play(track.key)} />)}
      {'key' in opened && library?.artist && service && library.artist.rows.map((row) => <Row key={row.title} title={row.title}><PlaylistCards playlists={row.playlists} open={open} /></Row>)}
    </>
  );
}

function Search({ open, openArtist, played }: Going & { openArtist: (track: Track) => void }) {
  const search = usePart('search');
  const [text, setText] = useState(search?.query ?? '');
  const [typing, setTyping] = useState(!search?.query);
  // A search left on another kind -- the radio stations -- finds music again here.
  useEffect(() => { if (search?.kind && search.kind !== 'MUSIC') send('searchKind', { kind: 'MUSIC' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The results come after the page does: the remote goes on to the first song, unless it has been moved.
  const found = !typing && !!search?.tracks.length;
  useEffect(() => { if (found && document.activeElement?.closest('.pills')) focusFirst(); }, [found]);
  const run = () => { if (text.trim()) { send('search', { query: text.trim() }); setTyping(false); } };
  if (typing) {
    return <><h1>{t('Search')}</h1><Keyboard value={text} change={setText} done={run} doneLabel={t('Search')} placeholder={t('Songs, artists…')} /></>;
  }
  const tracks = search?.tracks ?? [];
  const nothing = !tracks.length && !search?.playlists.length;
  // The artists of the songs found, each opening their page; the first song of each says whose service it is.
  const artists = tracks.filter((track, i) => track.artists[0] && tracks.findIndex((other) => other.artists[0]?.name === track.artists[0].name) === i).slice(0, 8);
  return (
    <>
      <h1>{t('Search')}</h1>
      <div className="pills"><Pill plain onClick={() => setTyping(true)}><SearchIcon size={20} /> {text || t('Songs, artists…')}</Pill></div>
      {search?.loading && nothing ? <Note>{t('Searching…')}</Note> : nothing && <Note>{t('Nothing found for “{0}”.', search?.query ?? '')}</Note>}
      {!!tracks.length && (
        <section className="shelf"><h2>{t('Songs')}</h2>
          {tracks.slice(0, 12).map((track, i) => <Song key={track.key} first={i === 0} number={String(i + 1)} track={track} onClick={() => { send('play', { track, list: tracks, origin: 'SEARCH' }); played(); }} />)}
        </section>
      )}
      {!!artists.length && <Row title={t('Artists')}>{artists.map((track) => <Card key={track.artists[0].name} round url={track.artworkUrl} title={track.artists[0].name} onClick={() => openArtist(track)} />)}</Row>}
      {!!search?.playlists.length && <Row title={t('Playlists')}><PlaylistCards playlists={search.playlists.slice(0, 30)} open={open} /></Row>}
      {tracks.length > 12 && <section className="shelf"><h2>{t('More songs')}</h2>{tracks.slice(12, 50).map((track, i) => <Song key={track.key} number={String(i + 13)} track={track} onClick={() => { send('play', { track, list: tracks, origin: 'SEARCH' }); played(); }} />)}</section>}
    </>
  );
}

function Queue({ played }: { played: () => void }) {
  const queue = usePart('queue');
  const start = Math.max(0, (queue?.currentIndex ?? 0) - 3);
  const some = useSome();
  const tracks = queue?.tracks ?? [];
  return (
    <>
      <h1>{t('Queue')}</h1>
      {!tracks.length && <Note>{t('Nothing queued. Pick a song from Home, Search or your Library.')}</Note>}
      {tracks.slice(start, start + some.count).map((track, i) => {
        const index = start + i;
        const now = index === queue!.currentIndex;
        return <Song key={`${index}:${track.key}`} first={now} on={now} number={now ? '▶' : String(index + 1)} note={now ? t('Playing now') : undefined} track={track} onFocus={() => some.near(i)} onClick={() => { send('jump', { index }); played(); }} />;
      })}
      {!!queue?.suggestions?.length && start + some.count >= tracks.length && (
        <section className="shelf"><h2>{t('Coming up after')}</h2>
          {queue.suggestions.map((track, i) => <Song key={track.key} number={String(tracks.length + i + 1)} track={track} onClick={() => { send('playSuggestion', { key: track.key }); played(); }} />)}
        </section>
      )}
    </>
  );
}

/** Radio stations, which Noctorium itself finds; the hosted player has none. */
function Stations({ played }: { played: () => void }) {
  const search = usePart('search');
  useEffect(() => {
    void send('searchKind', { kind: 'RADIO' }).then(() => send('search', { query: '' }));
    return () => { send('searchKind', { kind: 'MUSIC' }); };
  }, []);
  const stations = search?.stations ?? [];
  return (
    <>
      <h1>{t('Radio')}</h1>
      <p className="quiet">{t('The most listened-to stations where you are')}</p>
      {!stations.length && <Note>{search?.kind !== 'RADIO' || search.loading ? t('Finding stations…') : t('No stations could be found. Is the TV online?')}</Note>}
      <div className="grid">{stations.map((s) => <Card key={s.key} url={s.artworkUrl} title={s.title} subtitle={s.artistLine} onClick={() => { send('play', { track: s, list: [s], origin: 'LIBRARY' }); played(); }} />)}</div>
    </>
  );
}

function NowPlaying({ go, openArtist }: { go: (page: PageId) => void; openArtist: (track: Track) => void }) {
  const playback = usePart('playback');
  const queue = usePart('queue');
  const likes = usePart('likes');
  const [words, setWords] = useState(false);
  const track = playback?.track;
  if (!playback || !track) return <><h1>{t('Now playing')}</h1><Note>{t('Nothing is playing.')}</Note></>;
  const playing = playback.status === 'playing';
  // A radio station has no length, no lyrics and nothing to like.
  const station = (track.provider as string) === 'RADIO';
  const liked = isLiked(likes, track);
  const next = queue?.tracks[queue.currentIndex + 1] ?? queue?.suggestions?.[0];
  const art = bigArtwork(track.artworkUrl, 720);
  const round = (label: string, icon: ReactNode, press: () => void, on = false, big = false) => (
    <button type="button" className={cls('round', on && 'on', big && 'big')} aria-label={label} data-first={big || undefined} onClick={press}>{icon}</button>
  );
  return (
    <div className={cls('now', words && 'with-lyrics')}>
      {art && <img className="backdrop" key={art} src={art} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      <div className={cls('now-art', HOSTED && isYouTube(track) && 'video')}>
        {HOSTED && isYouTube(track) ? <div className="yt-slot" /> : <Cover url={track.artworkUrl} size={720} />}
      </div>
      <div className="now-text">
        <h1>{track.title}</h1>
        {station ? <p className="quiet">{track.artistLine}</p> : <button type="button" className="artist" onClick={() => openArtist(track)}>{track.artistLine}</button>}
        {track.album && <p className="quiet">{track.album.title}</p>}
        {station ? <p className="live">{playback.status === 'resolving' ? t('Loading…') : t('Live')}</p> : <Progress />}
        {playback.status === 'error' && <p className="bad">{playback.error ?? t('This song couldn’t be played.')}</p>}
        <div className="row controls">
          {round(t('Shuffle'), <Shuffle />, () => send('shuffle'), queue?.shuffle)}
          {round(t('Previous'), <SkipBack />, () => send('previous'))}
          {round(playing ? t('Pause') : t('Play'), playing ? <Pause /> : <Play />, () => send('toggle'), false, true)}
          {round(t('Next song'), <SkipForward />, () => send('next'))}
          {round(t('Repeat'), queue?.repeat === 'one' ? <Repeat1 /> : <Repeat />, () => send('repeat'), !!queue && queue.repeat !== 'off')}
          {!station && round(liked ? t('Unlike') : t('Like'), <Heart fill={liked ? 'currentColor' : 'none'} />, () => send('like', { track }), liked)}
          {!station && round(t('Lyrics'), <Mic2 />, () => setWords(!words), words)}
        </div>
        {next && !words && <button type="button" className="artist next" onClick={() => go('queue')}>{t('Up next: {0} · {1}', next.title, next.artistLine)}</button>}
        {words && !station && <Lyrics track={track} />}
      </div>
    </div>
  );
}

function Progress() {
  const playback = usePart('playback')!;
  const position = usePosition();
  const duration = playback.durationMs || playback.track?.durationMs || 0;
  return (
    <div className="seek">
      <div className="progress"><i style={{ width: `${duration ? Math.min(100, (position / duration) * 100) : 0}%` }} /></div>
      <span>{playback.status === 'resolving' ? t('Loading…') : formatTime(position)}</span><span>{duration ? formatTime(duration) : ''}</span>
    </div>
  );
}

function Lyrics({ track }: { track: Track }) {
  const lyrics = usePart('lyrics');
  const position = usePosition();
  const lines = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lyrics?.trackKey !== track.key) send('lyrics', { track }); }, [track.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const source = lyrics?.trackKey === track.key ? lyricsShown(lyrics) : undefined;
  const active = source?.synced ? activeLine(source.lines, position) : -1;
  useEffect(() => {
    const line = lines.current?.children[Math.max(0, active)] as HTMLElement | undefined;
    if (line && lines.current) lines.current.scrollTop = line.offsetTop - lines.current.clientHeight / 2 + line.clientHeight / 2;
  }, [active, source]);
  if (!source) return <Note>{!lyrics || lyrics.loading || lyrics.trackKey !== track.key ? t('Looking for the lyrics…') : t('No lyrics found for this song.')}</Note>;
  return <div className="lyrics" ref={lines}>{source.lines.map((line, i) => <p key={i} className={cls(i === active && 'sung', !source.synced && 'plain')}>{line.text || '♪'}</p>)}</div>;
}

function Together({ go }: { go: (page: PageId) => void }) {
  const together = usePart('together');
  const account = usePart('account');
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  if (!together) return <><h1>{t('Listen together')}</h1><Note>{t('Loading…')}</Note></>;
  return (
    <>
      <h1>{t('Listen together')}</h1>
      <p className="quiet">{together.says}</p>
      {together.message && <p className="note">{together.message}</p>}
      {together.code ? (
        <>
          <div className="room">
            <Code text={together.partyLink ?? together.link ?? `https://listen.noctorium.xyz/${together.code}`} />
            <div>
              <div className="big-code">{together.code}</div>
              <Note>{t('Scan it, or join at listen.noctorium.xyz or in any Noctorium, with this code.')}</Note>
              {together.members.map((m) => <p key={m.id}>{m.host ? t('{0} (host)', m.name) : m.name}</p>)}
            </div>
          </div>
          <div className="pills">
            {together.isHost && <Pill plain onClick={() => send('roomForEveryone', { on: !together.everyone })}>{together.everyone ? t('Keep the controls to yourself') : t('Give everyone the controls')}</Pill>}
            <Pill plain onClick={() => send('leaveRoom')}>{t('Leave')}</Pill>
          </div>
        </>
      ) : !account?.signedIn ? (
        <><Note>{t('Rooms are for people with a Noctorium account.')}</Note><Pill onClick={() => go('settings')}>{t('Open Settings')}</Pill></>
      ) : joining ? (
        <Keyboard value={code} change={(v) => setCode(v.slice(0, 80))} done={() => { if (code.trim()) send('joinRoom', { code: code.trim() }); }} doneLabel={t('Join')} placeholder={t('Room code')} />
      ) : (
        <div className="pills"><Pill first disabled={together.busy} onClick={() => send('startRoom')}>{t('Start a room')}</Pill><Pill plain onClick={() => setJoining(true)}>{t('Join a room')}</Pill></div>
      )}
    </>
  );
}

/** Signing in with the phone: the address as a picture to scan, and the code its page asks for. */
function Account() {
  const account = usePart('account');
  if (account?.signedIn) {
    return (
      <>
        <Note>{t('Signed in as {0}', account.name || account.username || account.email || '')}</Note>
        <Pill plain onClick={() => send('signOut', { service: 'noctorium' })}>{t('Sign out')}</Pill>
      </>
    );
  }
  if (account?.deviceCode && account.deviceUrl) {
    return (
      <div className="room">
        <Code text={account.deviceUrl} />
        <div>
          <Note>{t('Scan this with your phone, sign in there, and check that it shows this code:')}</Note>
          <div className="big-code">{account.deviceCode}</div>
          <Pill plain onClick={() => send('noctoriumBrowserSignInCancel')}>{t('Cancel')}</Pill>
        </div>
      </div>
    );
  }
  return (
    <>
      {account?.message && <p className="bad">{account.message}</p>}
      <Note>{HOSTED ? t('Sign in to listen together and to count what you play.') : t('Sign in and your likes, playlists and listening come along.')}</Note>
      <Pill onClick={() => send('noctoriumBrowserSignIn')}>{t('Sign in with your phone')}</Pill>
    </>
  );
}

function Themes({ all }: { all?: boolean }) {
  const settings = usePart('settings')!;
  const themes = settings.themes.filter((theme) => (all ? theme.name !== 'CUSTOM' : SETUP_THEMES.indexOf(theme.name) >= 0));
  return (
    <div className="row pills">
      {themes.map((theme, i) => (
        <Pill key={theme.name} first={!all && i === 0} on={settings.theme === theme.name} plain onClick={() => send('theme', { name: theme.name })}>
          <i className="swatch" style={{ background: theme.background }} /><i className="swatch" style={{ background: theme.accent }} />{theme.title}
        </Pill>
      ))}
    </div>
  );
}

function Settings() {
  const settings = usePart('settings')!;
  const autoplay = settings.autoplay !== false;
  return (
    <>
      <h1>{t('Settings')}</h1>
      <section className="group"><h2>{t('Noctorium account')}</h2><Account /></section>
      <section className="group"><h2>{t('Look')}</h2><Themes all /></section>
      <section className="group"><h2>{t('Language')}</h2><Languages /></section>
      <section className="group">
        <h2>{t('Playing')}</h2>
        <div className="lines">
          <button type="button" className="line" aria-pressed={autoplay} onClick={() => send('autoplay', { on: !autoplay })}><b>{t('Similar songs when the queue runs out')}</b><span>{autoplay ? t('On') : t('Off')}</span></button>
        </div>
      </section>
      <SystemSettings />
      <p className="quiet">Noctorium {settings.version}</p>
    </>
  );
}

/** The first start: on Noctorium TV OS the language and the network, then a look, some moods, and listening. */
function Setup() {
  const settings = usePart('settings')!;
  const system = useSystem();
  // Settled once, so that a step does not go from under somebody when the network comes up.
  const [steps, setSteps] = useState<string[]>();
  const [at, setAt] = useState(0);
  const [waited, setWaited] = useState(HOSTED);
  useEffect(() => { const timer = window.setTimeout(() => setWaited(true), 1500); return () => window.clearTimeout(timer); }, []);
  useEffect(() => {
    if (!steps && (waited || system)) setSteps([...(system && !system.live ? ['language', ...(system.online ? [] : ['wifi'])] : []), 'look', 'taste', 'done']);
  }, [steps, system, waited]);
  if (!steps) return <div className="gate"><NoctoriumMark /><h1>Noctorium</h1><p>{t('Starting…')}</p></div>;
  const step = steps[at];
  const next = () => setAt(at + 1);
  const moods = settings.taste?.moods ?? [];
  const said: Record<string, string> = { FOCUS: t('Focus'), GYM: t('Gym'), CHILL: t('Chill'), PARTY: t('Party'), SLEEP: t('Sleep'), SAD: t('Sad'), HAPPY: t('Happy') };
  return (
    <main className="page setup" key={step}>
      <p className="step">{t('Step {0} of {1}', at + 1, steps.length)}</p>
      {step === 'language' && <><h1>{t('Choose your language')}</h1><Languages first /></>}
      {step === 'wifi' && <><h1>{t('Connect to the internet')}</h1><Wifi connected={next} /></>}
      {step === 'look' && <><h1>{t('Pick a look')}</h1><Note>{t('A theme to start with. There are more in Settings.')}</Note><Themes /></>}
      {step === 'taste' && (
        <><h1>{t('What do you like?')}</h1><Note>{t('Pick a few moods. Your first mix is made from them.')}</Note>
          <div className="row pills">{MOODS.map((m, i) => <Pill key={m.id} first={i === 0} on={moods.indexOf(m.id) >= 0} plain onClick={() => send('tasteMood', { mood: m.id })}>{said[m.id] ?? m.label}</Pill>)}</div></>
      )}
      {step === 'done' && <><h1>{t('You’re all set')}</h1><Note>{t('Move with the arrows, press OK to choose, and Back to go back.')}</Note></>}
      <div className="pills">
        {step === 'done'
          ? <Pill first onClick={() => send('firstMix')}>{moods.length ? t('Play my first mix') : t('Start listening')}</Pill>
          : <><Pill onClick={next}>{step === 'wifi' ? t('Skip') : t('Next')}</Pill>{at > 0 && <Pill plain onClick={() => setAt(at - 1)}>{t('Go back')}</Pill>}{step !== 'language' && step !== 'wifi' && <Pill plain onClick={() => send('finishSetup')}>{t('Skip setup')}</Pill>}</>}
      </div>
    </main>
  );
}
