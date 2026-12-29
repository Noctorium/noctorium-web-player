import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { live, send, usePart } from '../live';
import { HOSTED } from '../mode';
import type { Track } from '../types';
import { SPEEDS, isLiked, speedName } from '../util';
import { focusFirst, focusOn } from './focus';
import { Cover, Keyboard } from './pieces';
import { t } from './words';

/*
 * What a song can do besides play, at the side of the screen: OK held down on it, the remote's Menu key, or More beside
 * what is playing. A button says what it is about with [about], and useRemote in Tv.tsx opens this for it.
 */

export interface About {
  track: Track;
  /** The listener's own playlist it is in, by its id. */
  local?: string;
  /** Its place in the queue. */
  index?: number;
  /** It is what plays now, so the menu has the player's own choices too. */
  playing?: boolean;
}
type View = 'main' | 'playlists' | 'new' | 'sleep' | 'speed' | 'lyrics' | 'devices';

const held = new WeakMap<Element, About>();
/** For a button's ref: what its menu is about. A radio station has none. */
export const about = (what: About) => (el: HTMLElement | null) => { if (el && (what.track.provider as string) !== 'RADIO') held.set(el, what); };
export const hasMenu = (el: Element | null): boolean => !!el && held.has(el);

let shown: { what: About; view: View } | undefined;
let from: HTMLElement | null = null;
const listeners = new Set<() => void>();
const show = (next: typeof shown) => { shown = next; listeners.forEach((l) => l()); };

export function openMenu(el: Element | null, what = el ? held.get(el) : undefined) {
  if (!what) return;
  from = el as HTMLElement;
  show({ what, view: 'main' });
}

/** Back, where a menu is open: to its first list, or away. */
export function menuBack(): boolean {
  if (!shown) return false;
  if (shown.view !== 'main') show({ what: shown.what, view: 'main' });
  else close();
  return true;
}

function close() {
  show(undefined);
  // The song may have left the list it was in: then the page's own first button.
  requestAnimationFrame(() => (from?.isConnected ? focusOn(from) : focusFirst()));
}

export function Menu({ openArtist }: { openArtist: (track: Track) => void }) {
  const now = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => shown);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (now) focusFirst(); }, [now]);
  if (!now) return null;
  const { track } = now.what;
  return (
    <div className="shade" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="menu" role="dialog" aria-label={track.title} ref={box} key={now.view}>
        <div className="menu-song"><Cover url={track.artworkUrl} size={120} /><span><b>{track.title}</b><small>{track.artistLine}</small></span></div>
        <Choices what={now.what} view={now.view} openArtist={openArtist} />
      </div>
    </div>
  );
}

function Line({ children, note, first, onClick }: { children: ReactNode; note?: string; first?: boolean; onClick: () => void }) {
  return <button type="button" className="line" data-first={first || undefined} onClick={onClick}><b>{children}</b>{note && <span>{note}</span>}</button>;
}

function Choices({ what, view, openArtist }: { what: About; view: View; openArtist: (track: Track) => void }) {
  const { track, local, index, playing } = what;
  const likes = usePart('likes');
  const queue = usePart('queue');
  const home = usePart('home');
  const library = usePart('library');
  const downloads = usePart('downloads');
  const playback = usePart('playback');
  const settings = usePart('settings');
  const lyrics = usePart('lyrics');
  const connect = usePart('connect');
  const [name, setName] = useState('');
  // Noctorium says some of these itself: on a computer about playlists, on the web about the queue.
  const added = (title: string) => (HOSTED ? t('Added to {0}', title) : undefined);
  const queued = (says: string) => (HOSTED ? undefined : says);
  const go = (to: View) => show({ what, view: to });
  const act = (type: string, fields: Record<string, unknown>, says?: string) => () => {
    close();
    void send(type, fields).then((problem) => { if (says && !problem) live.notice(says, 'good'); });
  };

  if (view === 'playlists') {
    const own = (library?.local ?? []).filter((p) => !p.smart);
    // YouTube's and SoundCloud's own playlists take their own songs alone.
    const theirs = (library?.playlists ?? []).filter((p) => p.editable && p.provider === track.provider);
    return (
      <>
        <Line first onClick={() => go('new')}>{t('New playlist')}</Line>
        {own.map((p) => <Line key={p.id} onClick={act('addToPlaylist', { track, localId: p.id }, added(p.title))}>{p.title}</Line>)}
        {theirs.map((p) => <Line key={p.key} onClick={act('addToPlaylist', { track, key: p.key }, added(p.title))}>{p.title}</Line>)}
      </>
    );
  }
  if (view === 'new') {
    const make = () => { if (name.trim()) act('createPlaylist', { title: name.trim(), track }, t('Added to {0}', name.trim()))(); };
    return <Keyboard value={name} change={(v) => setName(v.slice(0, 80))} done={make} doneLabel={t('Create')} placeholder={t('Name of the playlist')} />;
  }
  if (view === 'sleep') {
    return (
      <>
        {playback?.sleep.kind !== 'off' && <Line first onClick={act('sleep', { how: 'off' })}>{t('Turn the timer off')}</Line>}
        {[15, 30, 45, 60, 90].map((m, i) => <Line key={m} first={i === 0} onClick={act('sleep', { how: 'in', minutes: m }, t('The music stops in {0} minutes', m))}>{t('{0} minutes', m)}</Line>)}
        <Line onClick={act('sleep', { how: 'endOfTrack' }, t('The music stops after this song'))}>{t('After this song')}</Line>
      </>
    );
  }
  if (view === 'speed') {
    const speed = settings?.playbackSpeed ?? 1;
    return <>{SPEEDS.map((s) => <Line key={s} first={Math.abs(s - speed) < 0.01} note={Math.abs(s - speed) < 0.01 ? '✓' : undefined} onClick={act('speed', { value: s })}>{speedName(s)}</Line>)}</>;
  }
  if (view === 'lyrics') {
    const found = (lyrics?.trackKey === track.key ? lyrics.sources : []).filter((s) => s.lines.length);
    return (
      <>
        <Line first onClick={act('lyricsProvider', {})}>{t('Choose for me')}</Line>
        {found.map((s) => <Line key={s.provider} note={s.synced ? t('In time') : t('Text only')} onClick={act('lyricsProvider', { provider: s.provider })}>{s.name}</Line>)}
      </>
    );
  }
  if (view === 'devices') {
    return <>{connect?.devices.map((d, i) => <Line key={d.id} first={i === 0} onClick={act('playOn', { id: d.id })}>{d.name}</Line>)}</>;
  }

  const liked = isLiked(likes, track);
  const kept = downloads?.entries.some((d) => d.track.key === track.key);
  const pinned = home?.pinned.some((p) => p.key === track.key);
  const sleep = playback?.sleep;
  return (
    <>
      {playing && (
        <>
          <Line first onClick={() => go('sleep')} note={sleep?.kind === 'countdown' ? t('{0} minutes', Math.ceil((sleep.remainingMs ?? 0) / 60_000)) : sleep?.kind === 'endOfTrack' ? t('After this song') : undefined}>{t('Sleep timer')}</Line>
          {!HOSTED && <Line onClick={() => go('speed')} note={speedName(settings?.playbackSpeed ?? 1)}>{t('Speed')}</Line>}
          <Line onClick={() => go('lyrics')}>{t('Where the lyrics come from')}</Line>
          {!!connect?.devices.length && <Line onClick={() => go('devices')}>{t('Play on another device')}</Line>}
        </>
      )}
      {!playing && (index == null
        ? <Line first onClick={act('playNext', { track }, queued(t('Plays next')))}>{t('Play next')}</Line>
        : index !== queue?.currentIndex && <Line first onClick={act('moveQueue', { from: index, to: index < queue!.currentIndex ? queue!.currentIndex : queue!.currentIndex + 1 }, t('Plays next'))}>{t('Play next')}</Line>)}
      {!playing && index == null && <Line onClick={act('addToQueue', { track }, queued(t('Added to the queue')))}>{t('Add to the queue')}</Line>}
      <Line onClick={act('like', { track })}>{liked ? t('Unlike') : t('Like')}</Line>
      <Line onClick={() => go('playlists')}>{t('Add to a playlist')}</Line>
      <Line onClick={act('radio', { track }, t('A radio from {0}', track.title))}>{t('Start a radio from it')}</Line>
      <Line onClick={() => { show(undefined); openArtist(track); }}>{t('Go to the artist')}</Line>
      {!HOSTED && (kept
        ? <Line onClick={act('deleteDownload', { key: track.key })}>{t('Delete the download')}</Line>
        : <Line onClick={act('download', { track }, t('Downloading {0}', track.title))}>{t('Download')}</Line>)}
      <Line onClick={act('pin', { track })}>{pinned ? t('Unpin from Home') : t('Pin to Home')}</Line>
      {queue?.radio && <Line onClick={act('notForRadio', { track })}>{t('Not for this radio')}</Line>}
      {index != null && index !== queue?.currentIndex && <Line onClick={act('removeQueue', { index })}>{t('Remove from the queue')}</Line>}
      {local && <Line onClick={act('removeFromPlaylist', { track, localId: local })}>{t('Remove from this playlist')}</Line>}
    </>
  );
}
