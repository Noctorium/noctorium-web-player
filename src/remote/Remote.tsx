import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ChevronDown, Disc3, GripVertical, Heart, Library as LibraryIcon, ListMusic, ListPlus, ListEnd, ListX, Maximize2, Mic2,
  Pause, Pin, Play, Radio, Repeat, Repeat1, Search as SearchIcon, Shuffle, SkipBack, SkipForward, Star, Trash2, Volume2, VolumeX, X,
} from '../icons';
import { live, send, useLive, usePart } from '../live';
import type { Playlist, Track } from '../types';
import { bigArtwork, cls, formatTime, isLiked, libraryOrder } from '../util';
import { VISUALISER_STYLES } from '../base/looks';
import { Visualiser } from '../components/Visualiser';
import { activeLine, lyricsShown } from './remoteLogic';

type Tab = 'now' | 'queue' | 'search' | 'library' | 'lyrics';
const TABS: { id: Tab; title: string; icon: ReactNode; key: string }[] = [
  { id: 'now', title: 'Now playing', icon: <Disc3 size={18} />, key: '1' },
  { id: 'queue', title: 'Queue', icon: <ListMusic size={18} />, key: '2' },
  { id: 'search', title: 'Search', icon: <SearchIcon size={18} />, key: '3' },
  { id: 'library', title: 'Library', icon: <LibraryIcon size={18} />, key: '4' },
  { id: 'lyrics', title: 'Lyrics', icon: <Mic2 size={18} />, key: '5' },
];
const MOODS = ['FOCUS', 'GYM', 'CHILL', 'PARTY', 'SLEEP', 'SAD', 'HAPPY'];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** Where the song is now: the last position Noctorium said, moved on by the time since, so the bar glides. */
function usePosition(): number {
  const playback = usePart('playback');
  const [, tick] = useState(0);
  useEffect(() => {
    if (playback?.status !== 'playing') return;
    let frame = requestAnimationFrame(function step() { tick((n) => n + 1); frame = requestAnimationFrame(step); });
    return () => cancelAnimationFrame(frame);
  }, [playback?.status]);
  if (!playback) return 0;
  const moved = playback.status === 'playing' ? performance.now() - live.playbackAt : 0;
  return Math.min(playback.positionMs + moved, playback.durationMs || Infinity);
}

/** Noctorium's colours on the page, following the theme and the accent live. */
function useTheme(): CSSProperties {
  const settings = usePart('settings');
  const c = settings?.colours;
  return useMemo(() => ({
    '--bg': c?.background ?? '#0b0910',
    '--panel': c?.panel ?? '#14111c',
    '--card': c?.card ?? '#1d1828',
    '--text': c?.text ?? '#f4f1fa',
    '--sub': c?.subtext ?? '#a59fb5',
    '--accent': c?.accent ?? '#8b5cf6',
    '--on-accent': c?.onAccent ?? '#ffffff',
  }) as CSSProperties, [c]);
}

function Cover({ track, size, className }: { track?: Track; size: number; className?: string }) {
  const url = bigArtwork(track?.artworkUrl, size > 200 ? 720 : 226);
  return url
    ? <img className={cls('cover', className)} src={url} alt="" width={size} height={size} draggable={false} />
    : <div className={cls('cover', 'cover-empty', className)} style={{ width: size, height: size }}><Disc3 size={size / 3} /></div>;
}

function IconButton({ label, onClick, active, big, children, disabled }: { label: string; onClick: () => void; active?: boolean; big?: boolean; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" className={cls('icon', active && 'on', big && 'big')} aria-label={label} title={label} aria-pressed={active} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/** Play, the two skips, shuffle, repeat and like; pressing shows at once, before Noctorium says so. */
function Controls({ compact }: { compact?: boolean }) {
  const playback = usePart('playback');
  const queue = usePart('queue');
  const likes = usePart('likes');
  const [optimistic, setOptimistic] = useState<boolean | undefined>();
  useEffect(() => setOptimistic(undefined), [playback?.status]);
  const playing = optimistic ?? playback?.status === 'playing';
  const track = playback?.track;
  const liked = !!track && isLiked(likes, track);
  const size = compact ? 18 : 22;
  return (
    <div className={cls('controls', compact && 'compact')}>
      {!compact && <IconButton label="Shuffle" active={queue?.shuffle} onClick={() => send('shuffle')}><Shuffle size={size} /></IconButton>}
      <IconButton label="Previous" onClick={() => send('previous')}><SkipBack size={size} /></IconButton>
      <IconButton big label={playing ? 'Pause' : 'Play'} onClick={() => { setOptimistic(!playing); send('toggle'); }}>
        {playing ? <Pause size={size + 6} /> : <Play size={size + 6} />}
      </IconButton>
      <IconButton label="Next" onClick={() => send('next')}><SkipForward size={size} /></IconButton>
      {!compact && (
        <IconButton label={`Repeat: ${queue?.repeat ?? 'off'}`} active={queue?.repeat !== 'off'} onClick={() => send('repeat')}>
          {queue?.repeat === 'one' ? <Repeat1 size={size} /> : <Repeat size={size} />}
        </IconButton>
      )}
      {track && (
        <IconButton label={liked ? 'Unlike' : 'Like'} active={liked} onClick={() => send('like', { track })}>
          <Heart size={size} fill={liked ? 'currentColor' : 'none'} />
        </IconButton>
      )}
    </div>
  );
}

/** The seek bar, which follows the song smoothly and seeks where it is let go. */
function Seek() {
  const playback = usePart('playback');
  const position = usePosition();
  const [dragging, setDragging] = useState<number | undefined>();
  const duration = playback?.durationMs ?? 0;
  const shown = dragging ?? position;
  return (
    <div className="seek">
      <span>{formatTime(shown)}</span>
      <input
        type="range" min={0} max={Math.max(duration, 1)} value={Math.min(shown, duration)} aria-label="Seek" disabled={!duration}
        style={{ '--fill': `${duration ? (shown / duration) * 100 : 0}%` } as CSSProperties}
        onChange={(e) => setDragging(Number(e.target.value))}
        onPointerUp={() => { if (dragging !== undefined) { send('seek', { positionMs: Math.round(dragging) }); setDragging(undefined); } }}
        onKeyUp={() => { if (dragging !== undefined) { send('seek', { positionMs: Math.round(dragging) }); setDragging(undefined); } }}
      />
      <span>{formatTime(duration)}</span>
    </div>
  );
}

function VolumeControl() {
  const playback = usePart('playback');
  const [level, setLevel] = useState<number | undefined>();
  const volume = level ?? playback?.volume ?? 1;
  useEffect(() => setLevel(undefined), [playback?.volume]);
  return (
    <div className="volume">
      <IconButton label={playback?.muted ? 'Unmute' : 'Mute'} active={playback?.muted} onClick={() => send('mute')}>
        {playback?.muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </IconButton>
      <input
        type="range" min={0} max={1} step={0.01} value={volume} aria-label="Volume"
        style={{ '--fill': `${volume * 100}%` } as CSSProperties}
        onChange={(e) => { const v = Number(e.target.value); setLevel(v); send('volume', { value: v }); }}
      />
    </div>
  );
}

function NowPlaying({ go }: { go: (tab: Tab) => void }) {
  const playback = usePart('playback');
  const queue = usePart('queue');
  const settings = usePart('settings');
  const track = playback?.track;
  const [style, setStyle] = useState(() => localStorage.getItem('remote.visualiser') ?? 'BARS');
  const artist = track?.artists[0];
  return (
    <section className="now" aria-label="Now playing">
      <Cover track={track} size={300} className="now-cover" />
      <div className="now-text">
        <h1>{track?.title ?? (playback?.status === 'resolving' ? 'Starting…' : 'Nothing playing')}</h1>
        {track && (
          <p>
            <button type="button" className="link" onClick={() => { if (artist) { send('openArtist', { provider: track.provider, name: artist.name }); go('library'); } }}>
              {track.artistLine}
            </button>
            {track.album && <span className="sub"> · {track.album.title}</span>}
          </p>
        )}
        {queue?.origin && <p className="sub small">Playing from {queue.origin}</p>}
        {playback?.error && <p className="bad small">{playback.error}</p>}
      </div>
      <Seek />
      <Controls />
      <div className="now-row">
        <VolumeControl />
        <label className="pick">Speed
          <select value={settings?.playbackSpeed ?? 1} onChange={(e) => send('speed', { value: Number(e.target.value) })}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
        <label className="pick">Crossfade
          <select value={settings?.crossfade ?? 0} onChange={(e) => send('crossfade', { seconds: Number(e.target.value) })}>
            {[0, 2, 4, 6, 8, 12].map((s) => <option key={s} value={s}>{s ? `${s} s` : 'Off'}</option>)}
          </select>
        </label>
        {track && <button type="button" className="chip" onClick={() => send('radio', { track })}><Radio size={14} /> Song radio</button>}
        {artist && <button type="button" className="chip" onClick={() => send('artistRadio', { name: artist.name })}><Star size={14} /> {artist.name} radio</button>}
      </div>
      <div className="visual">
        <Visualiser style={style} className="remote-visualiser" />
        <label className="pick">Visualiser
          <select value={style} onChange={(e) => { setStyle(e.target.value); localStorage.setItem('remote.visualiser', e.target.value); }}>
            {VISUALISER_STYLES.map((v) => <option key={v.name} value={v.name}>{v.title}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}

function TrackRow({ track, playing, onPlay, actions, drag }: { track: Track; playing?: boolean; onPlay: () => void; actions?: ReactNode; drag?: ReactNode }) {
  return (
    <li className={cls('row', playing && 'playing')}>
      {drag}
      <button type="button" className="row-main" onClick={onPlay} aria-label={`Play ${track.title} by ${track.artistLine}`}>
        <Cover track={track} size={40} />
        <span className="row-text"><b>{track.title}</b><span className="sub">{track.artistLine}</span></span>
        <span className="sub small">{formatTime(track.durationMs)}</span>
      </button>
      {actions && <span className="row-actions">{actions}</span>}
    </li>
  );
}

function QueuePage() {
  const queue = usePart('queue');
  const [dragged, setDragged] = useState<number | undefined>();
  const [over, setOver] = useState<number | undefined>();
  if (!queue) return <p className="sub center">Waiting for Noctorium…</p>;
  const drop = (to: number) => {
    if (dragged !== undefined && dragged !== to) send('moveQueue', { from: dragged, to });
    setDragged(undefined);
    setOver(undefined);
  };
  return (
    <section aria-label="Queue">
      <div className="bar">
        <h2>Queue</h2>
        <span className="sub small">{queue.tracks.length} songs</span>
        <span className="grow" />
        <button type="button" className="chip" onClick={() => send('shuffleUpcoming')}><Shuffle size={14} /> Shuffle upcoming</button>
        <button type="button" className="chip" onClick={() => send('clearUpcoming')}><ListX size={14} /> Clear upcoming</button>
      </div>
      {queue.tracks.length === 0 && <p className="sub center">The queue is empty. Search for something to play.</p>}
      <ul className="list">
        {queue.tracks.map((track, index) => (
          <div
            key={`${track.key}-${index}`}
            draggable
            className={cls('drag', over === index && 'over')}
            onDragStart={() => setDragged(index)}
            onDragOver={(e) => { e.preventDefault(); setOver(index); }}
            onDrop={() => drop(index)}
            onDragEnd={() => { setDragged(undefined); setOver(undefined); }}
          >
            <TrackRow
              track={track}
              playing={index === queue.currentIndex}
              onPlay={() => send('jump', { index })}
              drag={<span className="grip" aria-hidden><GripVertical size={16} /></span>}
              actions={<>
                {index > 0 && <IconButton label="Move up" onClick={() => send('moveQueue', { from: index, to: index - 1 })}><ListEnd size={16} style={{ transform: 'rotate(180deg)' }} /></IconButton>}
                <IconButton label="Remove" onClick={() => send('removeQueue', { index })}><Trash2 size={16} /></IconButton>
              </>}
            />
          </div>
        ))}
      </ul>
      {!!queue.suggestions?.length && (
        <>
          <h3>Coming up after{queue.suggestionsFrom ? `, from ${queue.suggestionsFrom}` : ''}</h3>
          <ul className="list">
            {queue.suggestions.map((track) => (
              <TrackRow key={track.key} track={track} onPlay={() => send('playSuggestion', { key: track.key })}
                actions={<IconButton label="Keep in the queue" onClick={() => send('keepSuggestion', { key: track.key })}><Pin size={16} /></IconButton>} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function TrackActions({ track }: { track: Track }) {
  return <>
    <IconButton label="Play next" onClick={() => send('playNext', { track })}><ListPlus size={16} /></IconButton>
    <IconButton label="Add to queue" onClick={() => send('addToQueue', { track })}><ListEnd size={16} /></IconButton>
    <IconButton label="Song radio" onClick={() => send('radio', { track })}><Radio size={16} /></IconButton>
  </>;
}

function SearchPage({ focus }: { focus: number }) {
  const search = usePart('search');
  const [query, setQuery] = useState(search?.query ?? '');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); }, [focus]);
  useEffect(() => {
    if (query.trim() === (search?.query ?? '').trim()) return;
    const wait = setTimeout(() => send('search', { query }), 320);
    return () => clearTimeout(wait);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const tracks = search?.tracks ?? [];
  return (
    <section aria-label="Search">
      <div className="searchbox">
        <SearchIcon size={18} />
        <input ref={box} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Songs, artists, playlists…" aria-label="Search" />
        {query && <IconButton label="Clear" onClick={() => setQuery('')}><X size={16} /></IconButton>}
      </div>
      {search?.loading && <div className="loading" aria-label="Searching" />}
      {!!search?.artists.length && (
        <div className="chips">
          {search.artists.slice(0, 6).map((a) => (
            <button type="button" key={a.id} className="chip" onClick={() => send('artistRadio', { name: a.name })}><Star size={14} /> {a.name} radio</button>
          ))}
        </div>
      )}
      <ul className="list">
        {tracks.map((track, index) => (
          <TrackRow key={track.key} track={track} onPlay={() => send('play', { track, list: tracks.slice(index) })} actions={<TrackActions track={track} />} />
        ))}
      </ul>
      {!!search?.playlists.length && <h3>Playlists</h3>}
      <div className="grid">
        {search?.playlists.slice(0, 12).map((p) => <PlaylistCard key={p.key} playlist={p} />)}
      </div>
    </section>
  );
}

function PlaylistCard({ playlist }: { playlist: Playlist }) {
  return (
    <button type="button" className="card" onClick={() => send('openPlaylist', { key: playlist.key })} aria-label={`Open ${playlist.title}`}>
      {playlist.artworkUrl ? <img className="cover" src={bigArtwork(playlist.artworkUrl, 300)} alt="" /> : <div className="cover cover-empty"><ListMusic size={36} /></div>}
      <b>{playlist.title}</b>
      <span className="sub small">{playlist.ownerName ?? (playlist.trackCount !== undefined ? `${playlist.trackCount} songs` : '')}</span>
    </button>
  );
}

function LibraryPage() {
  const library = usePart('library');
  useEffect(() => { if (library && !library.loaded && !library.loading) send('refreshLibrary'); }, [library?.loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!library) return <p className="sub center">Waiting for Noctorium…</p>;
  const open = library.open;
  if (open) {
    const tracks = open.tracks ?? [];
    return (
      <section aria-label={open.title}>
        <div className="bar">
          <button type="button" className="chip" onClick={() => send('closePlaylist')}>‹ Library</button>
          <span className="grow" />
        </div>
        <div className="open-head">
          {open.artworkUrl ? <img className="cover" src={bigArtwork(open.artworkUrl, 300)} alt="" width={140} height={140} /> : <div className="cover cover-empty" style={{ width: 140, height: 140 }}><ListMusic size={40} /></div>}
          <div>
            <h2>{open.title}</h2>
            <p className="sub">{open.ownerName}{tracks.length ? ` · ${tracks.length} songs` : ''}</p>
            <div className="chips">
              <button type="button" className="chip accent" onClick={() => send('playPlaylist', { key: open.key })}><Play size={14} /> Play</button>
              <button type="button" className="chip" onClick={() => send('playPlaylist', { key: open.key, shuffle: true })}><Shuffle size={14} /> Shuffle</button>
            </div>
          </div>
        </div>
        {library.openLoading && <div className="loading" aria-label="Loading" />}
        {library.openError && <p className="bad">{library.openError}</p>}
        <ul className="list">
          {tracks.map((track) => (
            <TrackRow key={track.key} track={track} onPlay={() => send('playPlaylist', { key: open.key, startAt: track.key })} actions={<TrackActions track={track} />} />
          ))}
        </ul>
      </section>
    );
  }
  const ordered = libraryOrder(library.playlists, library.pinned ?? [], {}, (p) => p.key);
  return (
    <section aria-label="Library">
      <div className="bar"><h2>Library</h2><span className="grow" /><button type="button" className="chip" onClick={() => send('refreshLibrary')}>Refresh</button></div>
      <h3>Mood radio</h3>
      <div className="chips">
        {MOODS.map((m) => <button type="button" key={m} className="chip" onClick={() => send('moodRadio', { mood: m })}><Radio size={14} /> {m[0] + m.slice(1).toLowerCase()}</button>)}
      </div>
      {library.loading && <div className="loading" aria-label="Loading" />}
      {library.error && <p className="sub">{library.error}</p>}
      <div className="grid">
        {ordered.map((p) => <PlaylistCard key={p.key} playlist={p} />)}
      </div>
    </section>
  );
}

function LyricsPage() {
  const lyrics = usePart('lyrics');
  const playback = usePart('playback');
  const position = usePosition();
  const track = playback?.track;
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (track && lyrics?.trackKey !== track.key) send('lyrics', { track }); }, [track?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const source = lyricsShown(lyrics);
  const active = source?.synced ? activeLine(source.lines, position) : -1;
  useEffect(() => {
    const line = list.current?.children[active] as HTMLElement | undefined;
    line?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [active]);
  if (!track) return <p className="sub center">Play something to see its lyrics.</p>;
  if (!source) return <p className="sub center">{lyrics?.loading ? 'Looking for the lyrics…' : 'No lyrics found for this song.'}</p>;
  return (
    <section aria-label="Lyrics" className="lyrics">
      <ol ref={list}>
        {source.lines.map((line, index) => (
          <li key={index} className={cls(index === active && 'active', index < active && 'past')}>
            {source.synced && line.startMs !== undefined
              ? <button type="button" onClick={() => send('seek', { positionMs: line.startMs })}>{line.text || '♪'}</button>
              : line.text || '\u00a0'}
          </li>
        ))}
      </ol>
      <p className="sub small">From {source.name}{source.attribution ? ` · ${source.attribution}` : ''}</p>
    </section>
  );
}

function Mini({ leave }: { leave: () => void }) {
  const playback = usePart('playback');
  const track = playback?.track;
  return (
    <main className="mini" data-tauri-drag-region>
      <Cover track={track} size={96} />
      <div className="mini-side">
        <b className="ellipsis">{track?.title ?? 'Nothing playing'}</b>
        <span className="sub ellipsis">{track?.artistLine}</span>
        <Seek />
        <div className="mini-row"><Controls compact /><IconButton label="Leave the mini player" onClick={leave}><Maximize2 size={16} /></IconButton></div>
      </div>
    </main>
  );
}

function PlayerBar() {
  const playback = usePart('playback');
  return (
    <footer className="playerbar">
      <Cover track={playback?.track} size={48} />
      <span className="row-text"><b className="ellipsis">{playback?.track?.title ?? 'Nothing playing'}</b><span className="sub ellipsis">{playback?.track?.artistLine}</span></span>
      <Controls compact />
      <div className="playerbar-seek"><Seek /></div>
    </footer>
  );
}

export function Remote() {
  const theme = useTheme();
  const connection = useLive((l) => l.connection);
  const notices = useLive((l) => l.notices);
  const [tab, setTab] = useState<Tab>('now');
  const [mini, setMini] = useState(false);
  const [searchFocus, setSearchFocus] = useState(0);

  // The window goes small and on top while the title says so (the shell watches it, as Noctorium Tauri's does).
  useEffect(() => { document.title = mini ? 'Mini · Noctorium Remote' : 'Noctorium Remote'; }, [mini]);
  useEffect(() => { document.body.style.background = (theme as Record<string, string>)['--bg']; }, [theme]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
      if (typing && e.key !== 'Escape') return;
      const playback = live.state.playback;
      const track = playback?.track;
      if (e.key === ' ') { e.preventDefault(); send('toggle'); }
      else if (e.key === 'ArrowRight' && e.shiftKey) send('next');
      else if (e.key === 'ArrowLeft' && e.shiftKey) send('previous');
      else if (e.key === 'ArrowRight' && playback) send('seek', { positionMs: playback.positionMs + 10_000 });
      else if (e.key === 'ArrowLeft' && playback) send('seek', { positionMs: Math.max(0, playback.positionMs - 10_000) });
      else if (e.key === 'ArrowUp' && playback) { e.preventDefault(); send('volume', { value: Math.min(1, playback.volume + 0.05) }); }
      else if (e.key === 'ArrowDown' && playback) { e.preventDefault(); send('volume', { value: Math.max(0, playback.volume - 0.05) }); }
      else if (e.key.toLowerCase() === 'l' && track) send('like', { track });
      else if (e.key.toLowerCase() === 'm') setMini((m) => !m);
      else if (e.key === '/') { e.preventDefault(); setTab('search'); setSearchFocus((n) => n + 1); }
      else if (e.key === 'Escape' && mini) setMini(false);
      else { const t = TABS.find((x) => x.key === e.key); if (t) setTab(t.id); }
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  }, [mini]);

  const status = connection === 'unauthorised'
    ? 'Noctorium did not let this window in. Open Remote again from Noctorium’s Settings › Remote control.'
    : connection !== 'open' ? 'Connecting to Noctorium…' : undefined;

  return (
    <div className={cls('remote', mini && 'is-mini')} style={theme}>
      {mini ? <Mini leave={() => setMini(false)} /> : (
        <>
          <nav className="tabs" aria-label="Pages">
            {TABS.map((t) => (
              <button type="button" key={t.id} className={cls('tab', tab === t.id && 'on')} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)} title={`${t.title} (${t.key})`}>
                {t.icon}<span>{t.title}</span>
              </button>
            ))}
            <span className="grow" />
            <IconButton label="Mini player (M)" onClick={() => setMini(true)}><ChevronDown size={18} /></IconButton>
          </nav>
          <main className="page" key={tab}>
            {tab === 'now' && <NowPlaying go={setTab} />}
            {tab === 'queue' && <QueuePage />}
            {tab === 'search' && <SearchPage focus={searchFocus} />}
            {tab === 'library' && <LibraryPage />}
            {tab === 'lyrics' && <LyricsPage />}
          </main>
          {tab !== 'now' && <PlayerBar />}
        </>
      )}
      {status && <div className="status" role="status">{status}</div>}
      <div className="notices" aria-live="polite">
        {notices.map((n) => <div key={n.id} className={cls('notice', n.tone)}>{n.text}</div>)}
      </div>
    </div>
  );
}
