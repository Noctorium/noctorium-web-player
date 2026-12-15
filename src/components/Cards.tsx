import type { ReactNode } from 'react';
import { Pin, Play } from '../icons';
import type { LocalPlaylist, Playlist, Track } from '../types';
import { send } from '../live';
import { go } from '../router';
import { openMenu } from '../ui';
import { bigArtwork, isArtist, plural, providerName } from '../util';
import { Badge, Cover } from './Common';
import { TrackMenu } from './Tracks';
import { HOSTED } from '../mode';

export function Shelf({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="shelf-title">{title}</h2>
      {subtitle && <p className="shelf-subtitle">{subtitle}</p>}
      <div className="shelf">{children}</div>
    </section>
  );
}

export function TrackCard({ track, list, origin }: { track: Track; list: Track[]; origin: string }) {
  return (
    <div
      className="card"
      role="button"
      tabIndex={0}
      onClick={() => send('play', { track, list, origin })}
      onKeyDown={(e) => { if (e.key === 'Enter') send('play', { track, list, origin }); }}
      onContextMenu={(e) => { e.preventDefault(); openMenu(e, <TrackMenu track={track} />); }}
    >
      <Cover url={bigArtwork(track.artworkUrl, 352)}>
        <span className="hover-play"><Play size={20} fill="currentColor" /></span>
      </Cover>
      <div className="card-title ellipsis">{track.title}</div>
      <div className="card-sub ellipsis">{track.artistLine || providerName[track.provider]}</div>
    </div>
  );
}

/** Pins a playlist to the top of the Library, or unpins it; on the cover, shown on hover and always while pinned. */
function PinToggle({ pinKey, pinned }: { pinKey: string; pinned: boolean }) {
  return (
    <button className={`pin-toggle ${pinned ? 'on' : ''}`} aria-label={pinned ? 'Unpin' : 'Pin to the top'} title={pinned ? 'Unpin' : 'Pin to the top'}
      onClick={(e) => { e.stopPropagation(); send('togglePin', { key: pinKey }); }}>
      <Pin size={16} fill={pinned ? 'currentColor' : 'none'} />
    </button>
  );
}

export function PlaylistCard({ playlist, pinned }: { playlist: Playlist; pinned?: boolean }) {
  const open = () => { send('openPlaylist', { key: playlist.key }); go(`/playlist/${encodeURIComponent(playlist.key)}`); };
  // An artist opens as what they put out: round like an artist, and saying so -- with where they are, on
  // Bandcamp; Spotify gives "Artist" as the owner itself.
  const artist = isArtist(playlist);
  const detail = artist
    ? ['Artist', playlist.ownerName !== 'Artist' ? playlist.ownerName : null]
    : [playlist.ownerName, playlist.trackCount != null ? plural(playlist.trackCount, 'track') : null];
  return (
    <div className="card" role="button" tabIndex={0} onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open(); }}>
      <Cover url={bigArtwork(playlist.artworkUrl, 352)} round={artist}>
        <button className="hover-play" aria-label={`Play ${playlist.title}`}
          onClick={(e) => { e.stopPropagation(); send('playPlaylist', { key: playlist.key }); }}>
          <Play size={20} fill="currentColor" />
        </button>
        {pinned !== undefined && <PinToggle pinKey={playlist.key} pinned={pinned} />}
      </Cover>
      <div className="card-title ellipsis">{playlist.title}</div>
      <div className="card-sub ellipsis" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <Badge provider={playlist.provider} />
        <span className="ellipsis">{detail.filter(Boolean).join(' · ')}</span>
      </div>
    </div>
  );
}

export function LocalCard({ playlist, pinned }: { playlist: LocalPlaylist; pinned?: boolean }) {
  const open = () => { send('openLocal', { id: playlist.id }); go(`/local/${encodeURIComponent(playlist.id)}`); };
  return (
    <div className="card" role="button" tabIndex={0} onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open(); }}>
      <Cover url={bigArtwork(playlist.artworkUrl, 352)}>
        {pinned !== undefined && <PinToggle pinKey={`local:${playlist.id}`} pinned={pinned} />}
      </Cover>
      <div className="card-title ellipsis">{playlist.title}</div>
      <div className="card-sub ellipsis" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        {!HOSTED && <Badge provider="LOCAL" />} {playlist.smart ? 'Smart playlist' : plural(playlist.tracks.length, 'track')}
      </div>
    </div>
  );
}
