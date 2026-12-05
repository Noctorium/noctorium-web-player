import { useState, type MouseEvent, type ReactNode } from 'react';
import { Download, FileAudio, Link2, ListEnd, ListPlus, ListStart, MoreHorizontal, Pause, Pin, Play, Plus, ExternalLink, Radio, Trash2, X } from '../icons';
import { LikeIcon } from './LikeIcon';
import { HOSTED } from '../mode';
import type { LocalPlaylist, Playlist, Track } from '../types';
import { live, send, usePart } from '../live';
import { canKeep, canLike, cls, formatTime, isLiked, pageUrl, providerName } from '../util';
import { Badge, Eq, Prompt } from './Common';
import { openDialog, openMenu } from '../ui';
import { saveShareCard } from '../shareCard';

/** Where a list came from, which decides what playing from it means and what can be done to it. */
export type Context =
  | { kind: 'list'; origin: string }
  | { kind: 'playlist'; playlist: Playlist }
  | { kind: 'local'; playlist: LocalPlaylist }
  | { kind: 'queue' }
  /** Autoplay's songs, lined up after the queue and not in it until they play or are kept. */
  | { kind: 'suggestions' }
  | { kind: 'downloads' };

/**
 * One of autoplay's songs, named by its key as well as where it was: autoplay may have moved on since the list
 * was drawn, and Noctorium then acts on the song that was shown, or on none.
 */
export const suggestion = (track: Track, index: number) => ({ key: track.key, index });

export function playFrom(context: Context, track: Track, list: Track[], index: number) {
  switch (context.kind) {
    case 'playlist': return send('playPlaylist', { key: context.playlist.key, startAt: track.key });
    case 'local': return send('playLocal', { id: context.playlist.id, startAt: track.key });
    case 'queue': return send('jump', { index });
    // It and the ones before it join the queue, and it plays.
    case 'suggestions': return send('playSuggestion', suggestion(track, index));
    case 'downloads': return send('playDownloads', { startAt: track.key });
    default: return send('play', { track, list, origin: context.origin });
  }
}

export function TrackList({ tracks, context, numbered = true, startIndex = 0, compact }: { tracks: Track[]; context: Context; numbered?: boolean; startIndex?: number; compact?: boolean }) {
  const playback = usePart('playback');
  const queue = usePart('queue');
  const likes = usePart('likes');
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const reorderable = context.kind === 'queue' || (context.kind === 'local' && !context.playlist.smart) ||
    (context.kind === 'playlist' && context.playlist.editable && context.playlist.provider !== 'SOUNDCLOUD');

  function drop(to: number) {
    if (dragging == null || dragging === to) return;
    const from = dragging + startIndex;
    const target = to + startIndex;
    if (context.kind === 'queue') send('moveQueue', { from, to: target });
    else if (context.kind === 'local') send('movePlaylistTrack', { localId: context.playlist.id, from, to: target });
    else if (context.kind === 'playlist') send('movePlaylistTrack', { key: context.playlist.key, from, to: target });
  }

  // Autoplay's songs are offered rather than chosen, and drawn dimmer; each has keep and drop at hand, in place of
  // the like, which is still in its menu.
  const suggested = context.kind === 'suggestions';
  return (
    <div className={cls('tracks', suggested && 'suggested', compact && 'compact', context.kind === 'queue' && 'queue-tracks')} role="list">
      {tracks.map((track, i) => {
        const index = i + startIndex;
        const playing = suggested ? false : context.kind === 'queue' ? index === queue?.currentIndex : playback?.track?.key === track.key;
        return (
          <TrackRow
            key={`${track.key}:${index}`}
            track={track}
            number={numbered ? index + 1 : undefined}
            playing={playing}
            paused={playback?.status !== 'playing'}
            liked={isLiked(likes, track)}
            likeable={!suggested && canLike(likes, track)}
            compact={compact}
            onPlay={() => (playing ? send('toggle') : playFrom(context, track, tracks, index))}
            onMenu={(e) => openMenu(e, <TrackMenu track={track} context={context} index={index} />)}
            extra={suggested && !compact ? (
              <>
                <button className="round-button" aria-label="Keep it in the queue" title="Keep it in the queue" onClick={() => send('keepSuggestion', suggestion(track, index))}><Plus size={17} /></button>
                <button className="round-button" aria-label="Drop it" title="Drop it" onClick={() => send('removeSuggestion', suggestion(track, index))}><X size={17} /></button>
              </>
            ) : undefined}
            drag={reorderable ? {
              dragging: dragging === i,
              over: over === i && dragging !== i,
              start: () => setDragging(i),
              enter: () => setOver(i),
              end: () => { setDragging(null); setOver(null); },
              drop: () => drop(i),
            } : undefined}
          />
        );
      })}
    </div>
  );
}

interface Drag { dragging: boolean; over: boolean; start(): void; enter(): void; end(): void; drop(): void }

export function TrackRow({ track, number, playing, paused, liked, likeable, compact, onPlay, onMenu, drag, extra }: {
  track: Track; number?: number; playing: boolean; paused: boolean; liked: boolean; likeable: boolean; compact?: boolean;
  onPlay(): void; onMenu(e: MouseEvent<HTMLButtonElement>): void; drag?: Drag;
  /** Buttons of the list's own, before the menu's. */
  extra?: ReactNode;
}) {
  return (
    <div
      role="listitem"
      className={cls('track', playing && 'playing', paused && 'paused', drag?.dragging && 'dragging', drag?.over && 'drop')}
      onDoubleClick={onPlay}
      onContextMenu={(e) => { e.preventDefault(); onMenu(e as unknown as MouseEvent<HTMLButtonElement>); }}
      draggable={!!drag}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; drag?.start(); }}
      onDragEnter={() => drag?.enter()}
      onDragOver={(e) => { if (drag) e.preventDefault(); }}
      onDragEnd={() => drag?.end()}
      onDrop={(e) => { e.preventDefault(); drag?.drop(); drag?.end(); }}
    >
      {!compact && <span className="number">{playing ? <Eq /> : number}</span>}
      <div className="thumb">
        {track.artworkUrl && <img src={track.artworkUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <button aria-label={playing && !paused ? 'Pause' : `Play ${track.title}`} onClick={onPlay}>
          {playing && !paused ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="title ellipsis">{track.title}</div>
        <div className="artist ellipsis">{track.artistLine || providerName[track.provider]}</div>
      </div>
      {!compact && <div className="album ellipsis">{track.album?.title ?? ''}</div>}
      {!compact && <span className="badge-cell"><Badge provider={track.provider} /></span>}
      {!compact && <span className="duration">{formatTime(track.durationMs)}</span>}
      <div className="actions">
        {!compact && likeable && (
          <button className={cls('round-button like', liked && 'on')} aria-label={liked ? 'Unlike' : 'Like'} onClick={() => send('like', { track })}>
            <LikeIcon size={17} liked={liked} />
          </button>
        )}
        {extra}
        <button className="round-button" aria-label="More" onClick={onMenu}><MoreHorizontal size={18} /></button>
      </div>
    </div>
  );
}

/** What can be done to a track, wherever it is listed. */
export function TrackMenu({ track, context, index }: { track: Track; context?: Context; index?: number }) {
  const likes = live.state.likes;
  const liked = isLiked(likes, track);
  const offered = context?.kind === 'suggestions' && index != null ? suggestion(track, index) : undefined;
  return (
    <>
      {offered ? (
        // One of autoplay's songs moves into the queue rather than being copied there, so it is not offered twice.
        <>
          <button onClick={() => send('playSuggestion', offered)}><Play size={17} /> Play it now</button>
          <button onClick={() => send('removeSuggestion', offered).then((e) => { if (!e) send('playNext', { track }); })}><ListStart size={17} /> Play next</button>
          <button onClick={() => send('keepSuggestion', offered).then((e) => !e && live.notice('Kept in the queue'))}><ListEnd size={17} /> Keep it in the queue</button>
        </>
      ) : (
        <>
          <button onClick={() => send('playNext', { track })}><ListStart size={17} /> Play next</button>
          <button onClick={() => send('addToQueue', { track }).then((e) => !e && live.notice('Added to the queue'))}><ListEnd size={17} /> Add to the queue</button>
        </>
      )}
      <button data-keep onClick={(e) => openMenu(e, <AddToPlaylist track={track} />)}><ListPlus size={17} /> Add to a playlist…</button>
      <hr />
      {canLike(likes, track) && (
        <button onClick={() => send('like', { track })}><LikeIcon size={17} liked={liked} /> {liked ? 'Remove from your likes' : HOSTED ? 'Like' : `Like on ${providerName[track.provider]}`}</button>
      )}
      <button onClick={() => send('radio', { track })}><Radio size={17} /> Start a radio from it</button>
      {live.state.queue?.radio && live.state.queue.tracks.some((t) => t.key === track.key) && (
        <button onClick={() => send('notForRadio', { track })}><X size={17} /> Not for this radio</button>
      )}
      {/* A Bandcamp song is for listening here; the file is the artist's to sell, from its page below. */}
      {live.state.downloads && canKeep(track) && <button onClick={() => send('download', { track }).then((e) => !e && live.notice(`Downloading ${track.title}…`))}><Download size={17} /> Download to keep</button>}
      {live.state.downloads?.canSaveAsMp3 && canKeep(track) && (
        <button onClick={() => send('export', { track }).then((e) => !e && live.notice(`Saving ${track.title} as an MP3…`))}><FileAudio size={17} /> Save as MP3 on the computer</button>
      )}
      <button onClick={() => send('pin', { track })}><Pin size={17} /> Pin to Home</button>
      <button onClick={() => { navigator.clipboard?.writeText(pageUrl(track)).then(() => live.notice('Link copied', 'good'), () => send('copyLink', { track })); }}><Link2 size={17} /> Copy the link</button>
      <button onClick={() => void saveShareCard(track)}><Download size={17} /> Save a share card</button>
      <button onClick={() => window.open(pageUrl(track), '_blank', 'noopener')}><ExternalLink size={17} /> {track.provider === 'BANDCAMP' ? 'Buy it on Bandcamp' : `Open on ${providerName[track.provider]}`}</button>
      {context?.kind === 'queue' && index != null && (
        <><hr /><button onClick={() => send('removeQueue', { index })}><Trash2 size={17} /> Take out of the queue</button></>
      )}
      {offered && (
        <><hr /><button onClick={() => send('removeSuggestion', offered)}><X size={17} /> Drop it</button></>
      )}
      {context?.kind === 'local' && !context.playlist.smart && (
        <><hr /><button onClick={() => send('removeFromPlaylist', { localId: context.playlist.id, track })}><Trash2 size={17} /> Take out of this playlist</button></>
      )}
      {context?.kind === 'playlist' && context.playlist.editable && (
        <><hr /><button onClick={() => send('removeFromPlaylist', { key: context.playlist.key, track })}><Trash2 size={17} /> Take out of this playlist</button></>
      )}
      {context?.kind === 'downloads' && (
        <><hr /><button onClick={() => send('deleteDownload', { key: track.key })}><Trash2 size={17} /> Delete the download</button></>
      )}
    </>
  );
}

/** The playlists this track can go in: the same service's own, and the ones on this computer. */
export function AddToPlaylist({ track }: { track: Track }) {
  const library = live.state.library;
  const youTube = track.provider === 'YOUTUBE_MUSIC' || track.provider === 'YOUTUBE_VIDEO';
  const service = (library?.playlists ?? []).filter((p) => p.editable && (track.provider === 'SOUNDCLOUD' ? p.provider === 'SOUNDCLOUD' : youTube && p.provider !== 'SOUNDCLOUD'));
  const make = (provider: string, where: string) => openDialog(
    <Prompt title={HOSTED ? 'New playlist' : `New playlist ${where}`} hint={provider === 'LOCAL' ? (HOSTED ? 'Kept in this browser.' : 'Kept in Noctorium on the computer.') : 'Private to begin with.'} action="Make it"
      submit={(title) => send('createPlaylist', { title, provider, track }).then((e) => !e && live.notice(`Made “${title}”`, 'good'))} />,
  );
  return (
    <>
      <div className="heading">Add to a playlist</div>
      {service.map((p) => (
        <button key={p.key} onClick={() => send('addToPlaylist', { key: p.key, track }).then((e) => !e && live.notice(`Added to ${p.title}`, 'good'))}>
          <Badge provider={p.provider} /> <span className="ellipsis">{p.title}</span>
        </button>
      ))}
      {(library?.local ?? []).filter((p) => !p.smart).map((p) => (
        <button key={p.id} onClick={() => send('addToPlaylist', { localId: p.id, track }).then((e) => !e && live.notice(`Added to ${p.title}`, 'good'))}>
          {!HOSTED && <Badge provider="LOCAL" />} <span className="ellipsis">{p.title}</span>
        </button>
      ))}
      <hr />
      {!HOSTED && (youTube || track.provider === 'SOUNDCLOUD') && (
        <button onClick={() => make(youTube ? 'YOUTUBE_MUSIC' : 'SOUNDCLOUD', `on ${youTube ? 'YouTube Music' : 'SoundCloud'}`)}><Plus size={17} /> New playlist on {youTube ? 'YouTube Music' : 'SoundCloud'}…</button>
      )}
      <button onClick={() => make('LOCAL', 'on the computer')}><Plus size={17} /> {HOSTED ? 'New playlist…' : 'New playlist on the computer…'}</button>
    </>
  );
}
