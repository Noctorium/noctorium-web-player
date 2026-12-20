import { useEffect } from 'react';
import { BookmarkCheck, BookmarkPlus, Download, ExternalLink, Globe, Heart, Library as LibraryIcon, Link2, Lock, Pencil, Pin, Play, Plus, Radio, RefreshCw, Shuffle, SlidersHorizontal, Trash2 } from '../icons';
import { SmartDialog } from '../components/SmartDialog';
import { send, usePart } from '../live';
import { go, useRoute } from '../router';
import { bigArtwork, canKeep, isLikedCollection, keepsFiles, playlistKind, plural, providerName, totalTime } from '../util';
import { Badge, Confirm, Cover, Dialog, Empty, Prompt, Spinner } from '../components/Common';
import { LocalCard, PlaylistCard, Shelf } from '../components/Cards';
import { TrackList } from '../components/Tracks';
import { closeDialog, openDialog } from '../ui';
import { useState } from 'react';
import type { Provider } from '../types';
import { HOSTED } from '../mode';
import { artistPageUrl } from '../artists';

export function Library() {
  const settings = usePart('settings');
  return settings?.desktopApp ? <DesktopLibrary /> : <ClassicLibrary />;
}

/** The desktop app's Library, as Noctorium draws it: liked songs as wide cards, then rows, pinned first. */
function DesktopLibrary() {
  const library = usePart('library');
  useEffect(() => { send('refreshLibrary'); }, []);
  const pins = library?.pinned ?? [];
  const pinRank = (k: string) => { const i = pins.indexOf(k); return i < 0 ? pins.length : i; };
  const liked = library?.playlists.filter(isLikedCollection) ?? [];
  const local = [...(library?.local ?? [])].sort((a, b) => pinRank(`local:${a.id}`) - pinRank(`local:${b.id}`));
  const lists = (library?.playlists.filter((p) => !isLikedCollection(p)) ?? []).sort((a, b) => pinRank(a.key) - pinRank(b.key));
  return (
    <>
      <div className="desktop-library-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="page-title" style={{ fontSize: 34, margin: 0 }}>Your library</h1>
          <p className="shelf-subtitle" style={{ margin: '4px 0 0' }}>Playlists you made or imported here, and playlists from your accounts and the links you follow.</p>
        </div>
        <button className="button primary" onClick={() => openDialog(<NewPlaylist />)}><Plus size={17} /> New playlist</button>
        <button className="button" onClick={() => openDialog(<SmartDialog title="New smart playlist" making submit={(title, rules) => send('createSmart', { title, rules })} />)}><SlidersHorizontal size={16} /> Smart playlist</button>
        <button className="button" onClick={() => go('/link')}><Link2 size={16} /> Paste link</button>
        <button className="round-button" aria-label="Reload playlists" title="Reload playlists" disabled={library?.loading} onClick={() => send('refreshLibrary', { force: true })}><RefreshCw size={18} /></button>
      </div>
      {library?.error && <div className="banner">{library.error}</div>}
      {library?.needsSoundCloudUsername && (
        <div className="banner">SoundCloud finds your playlists by your profile name.
          <button className="button small" style={{ marginLeft: 'auto' }} onClick={() => openDialog(
            <Prompt title="Your SoundCloud profile" hint="The name in soundcloud.com/<name>." submit={(name) => send('soundCloudUsername', { name: name.replace(/^https?:\/\/soundcloud\.com\//, '').replace(/\/$/, '') })} />,
          )}>Tell it</button>
        </div>
      )}
      {liked.length > 0 && (
        <div className="liked-row app-liked">
          {liked.map((p) => (
            <button key={p.key} className="liked-card" onClick={() => { send('openPlaylist', { key: p.key }); go(`/playlist/${encodeURIComponent(p.key)}`); }}>
              <span className="liked-heart"><Heart size={30} fill="currentColor" /></span>
              <span className="liked-words"><b>{p.title}</b><span>{providerName[p.provider]}{p.trackCount != null ? `  ·  ${plural(p.trackCount, 'song')}` : ''}</span></span>
              <Play size={26} fill="currentColor" />
            </button>
          ))}
        </div>
      )}
      {local.length > 0 && (
        <>
          <div className="library-rows local-rows">{local.map((p) => (
            <LibraryRow key={p.id} cover={p.artworkUrl ?? p.tracks[0]?.artworkUrl} title={p.title} pinKey={`local:${p.id}`} pinned={pins.includes(`local:${p.id}`)}
              line={p.smart ? 'Smart playlist' : `${plural(p.tracks.length, 'track')} • made in Noctorium`} badge={<Badge provider="LOCAL" />}
              open={() => { send('openLocal', { id: p.id }); go(`/local/${encodeURIComponent(p.id)}`); }} />
          ))}</div>
          <p className="library-rows-label">From your accounts and links</p>
        </>
      )}
      {library?.loading && !lists.length ? <div style={{ padding: 40, display: 'grid', placeItems: 'center' }}><Spinner /></div>
        : !lists.length && !liked.length ? <Empty icon={<LibraryIcon size={44} />} title="No playlists yet">Playlists you own on a connected service appear here.</Empty>
        : (
          <div className="library-rows">{lists.map((p) => (
            <LibraryRow key={p.key} cover={p.artworkUrl} title={p.title} pinKey={p.key} pinned={pins.includes(p.key)}
              line={[p.ownerName, p.trackCount != null ? plural(p.trackCount, 'track') : null].filter(Boolean).join(' • ') || providerName[p.provider]}
              badge={<>{p.isPublic != null && (p.isPublic ? <Globe size={14} /> : <Lock size={14} />)}<Badge provider={p.provider} /></>}
              open={() => { send('openPlaylist', { key: p.key }); go(`/playlist/${encodeURIComponent(p.key)}`); }} />
          ))}</div>
        )}
    </>
  );
}

function LibraryRow({ cover, title, line, badge, pinKey, pinned, open }: { cover?: string; title: string; line: string; badge: React.ReactNode; pinKey: string; pinned: boolean; open: () => void }) {
  return (
    <div className="library-row" role="button" tabIndex={0} onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open(); }}>
      <Cover url={cover} />
      <div className="library-row-words"><b className="ellipsis">{title}</b><span className="ellipsis">{line}</span></div>
      <button className={`round-button ${pinned ? 'on' : ''}`} aria-label={pinned ? 'Unpin' : 'Pin to the top'} title={pinned ? 'Unpin' : 'Pin to the top'}
        onClick={(e) => { e.stopPropagation(); send('togglePin', { key: pinKey }); }}><Pin size={17} fill={pinned ? 'currentColor' : 'none'} /></button>
      {badge}
    </div>
  );
}

function ClassicLibrary() {
  const library = usePart('library');
  const settings = usePart('settings');
  useEffect(() => { send('refreshLibrary'); }, []);
  // Bandcamp's are a fan's collection, a playlist for each release in it, and their wishlist; VK's, My music and
  // then the account's playlists; Deezer's, a public profile's playlists, loved tracks and albums.
  const groups: [Provider, string][] = [
    ['YOUTUBE_MUSIC', 'YouTube Music'], ['YOUTUBE_VIDEO', 'YouTube'], ['SOUNDCLOUD', 'SoundCloud'], ['SPOTIFY', 'Spotify'],
    ['BANDCAMP', 'Bandcamp'], ['VK', 'VK Music'], ['APPLE_MUSIC', 'Apple Music'], ['DEEZER', 'Deezer'], ['TIDAL', 'Tidal'],
  ];
  const fan = settings?.bandcamp?.username;
  // Pinned playlists head the page, in pin order, and are left out of their service's shelf below.
  const pins = library?.pinned ?? [];
  const pinnedKey = (p: { key: string } | { id: string }) => ('key' in p ? p.key : `local:${p.id}`);
  const isPinned = (p: { key: string } | { id: string }) => pins.includes(pinnedKey(p));
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <h1 className="page-title">Your library</h1>
        <span style={{ flex: 1 }} />
        {library?.loading && <Spinner />}
        {!HOSTED && <button className="button small" onClick={() => send('refreshLibrary', { force: true })}><RefreshCw size={15} /> Refresh</button>}
        <button className="button small primary" onClick={() => openDialog(HOSTED
          ? <Prompt title="New playlist" hint="Kept in this browser." action="Make it" submit={(title) => send('createPlaylist', { title, provider: 'LOCAL' })} />
          : <NewPlaylist />)}><Plus size={15} /> New playlist</button>
        <button className="button small" onClick={() => openDialog(<SmartDialog title="New smart playlist" making submit={(title, rules) => send('createSmart', { title, rules })} />)}>
          <SlidersHorizontal size={15} /> Smart playlist
        </button>
      </div>
      {library?.needsSoundCloudUsername && (
        <div className="banner">SoundCloud finds your playlists by your profile name.
          <button className="button small" style={{ marginLeft: 'auto' }} onClick={() => openDialog(
            <Prompt title="Your SoundCloud profile" hint="The name in soundcloud.com/<name>." submit={(name) => send('soundCloudUsername', { name: name.replace(/^https?:\/\/soundcloud\.com\//, '').replace(/\/$/, '') })} />,
          )}>Tell it</button>
        </div>
      )}
      {library?.error && <div className="banner">{library.error}</div>}
      {/* Liked songs first, as wide cards of their own: what is opened most, found first. */}
      {(() => {
        const liked = library?.playlists.filter(isLikedCollection) ?? [];
        const yours = HOSTED ? library?.local.find((p) => p.id === 'liked') : undefined;
        if (!liked.length && !yours) return null;
        return (
          <div className="liked-row">
            {yours && (
              <button className="liked-card" onClick={() => go(`/local/${encodeURIComponent(yours.id)}`)}>
                <span className="liked-heart"><Heart size={28} fill="currentColor" /></span>
                <span className="liked-words"><b>{yours.title}</b><span>{plural(yours.tracks.length, 'song')}</span></span>
                <Play size={22} fill="currentColor" />
              </button>
            )}
            {liked.map((p) => (
              <button key={p.key} className="liked-card" onClick={() => { send('openPlaylist', { key: p.key }); go(`/playlist/${encodeURIComponent(p.key)}`); }}>
                <span className="liked-heart"><Heart size={28} fill="currentColor" /></span>
                <span className="liked-words"><b>{p.title}</b><span>{providerName[p.provider]}{p.trackCount != null ? ` · ${plural(p.trackCount, 'song')}` : ''}</span></span>
                <Play size={22} fill="currentColor" />
              </button>
            ))}
          </div>
        );
      })()}
      {pins.length > 0 && library && (
        <section>
          <h2 className="shelf-title">Pinned</h2>
          <div className="grid">{pins.map((k) => {
            const local = library.local.find((p) => `local:${p.id}` === k);
            if (local) return <LocalCard key={k} playlist={local} pinned />;
            const listed = library.playlists.find((p) => p.key === k);
            return listed ? <PlaylistCard key={k} playlist={listed} pinned /> : null;
          })}</div>
        </section>
      )}
      {groups.map(([provider, title]) => {
        const lists = library?.playlists.filter((p) => p.provider === provider && !isLikedCollection(p) && !isPinned(p)) ?? [];
        if (!lists.length) return null;
        return (
          <section key={provider}>
            <h2 className="shelf-title">{title}</h2>
            <p className="shelf-subtitle">{provider === 'BANDCAMP' && fan ? `Your collection at bandcamp.com/${fan}` : plural(lists.length, 'playlist')}</p>
            <div className="grid">{lists.map((p) => <PlaylistCard key={p.key} playlist={p} pinned={false} />)}</div>
          </section>
        );
      })}
      {/* The hosted player's own liked songs head the page, above, rather than sitting among its playlists. */}
      {library?.local.some((p) => !(HOSTED && p.id === 'liked') && !isPinned(p)) ? (
        <section>
          <h2 className="shelf-title">{HOSTED ? 'Yours' : 'On the computer'}</h2>
          <p className="shelf-subtitle">{HOSTED ? 'Kept in this browser' : 'Kept in Noctorium, not on a service'}</p>
          <div className="grid">{library.local.filter((p) => !(HOSTED && p.id === 'liked') && !isPinned(p)).map((p) => <LocalCard key={p.id} playlist={p} pinned={false} />)}</div>
        </section>
      ) : null}
      {library && !library.loading && !library.playlists.length && !library.local.length && (
        <Empty icon={<LibraryIcon size={44} />} title="No playlists yet">
          {HOSTED ? 'Make one here, or save one you find in Search.' : <>Sign in under <a href="/settings" onClick={(e) => { e.preventDefault(); go('/settings'); }}>Settings</a> to see yours, or make one here.</>}
        </Empty>
      )}
    </>
  );
}

function NewPlaylist() {
  const [title, setTitle] = useState('');
  const [where, setWhere] = useState('YOUTUBE_MUSIC');
  const [isPublic, setPublic] = useState(false);
  const make = () => { closeDialog(); send('createPlaylist', { title: title.trim(), provider: where, public: isPublic }); };
  return (
    <Dialog title="New playlist" buttons={<><button className="button" onClick={closeDialog}>Cancel</button><button className="button primary" disabled={!title.trim()} onClick={make}>Make it</button></>}>
      <input className="field" autoFocus placeholder="Its name" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && title.trim()) make(); }} />
      <div className="chips" style={{ marginTop: 14 }}>
        {[['YOUTUBE_MUSIC', 'YouTube Music'], ['SOUNDCLOUD', 'SoundCloud'], ['LOCAL', 'This computer only']].map(([id, label]) => (
          <button key={id} className={`chip ${where === id ? 'on' : ''}`} onClick={() => setWhere(id)}>{label}</button>
        ))}
      </div>
      {where !== 'LOCAL' && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14, color: 'var(--subtext)' }}>
          <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} /> Anyone can see it
        </label>
      )}
    </Dialog>
  );
}

/** A playlist on a service, opened: its tracks, and everything that can be done to it there. */
export function PlaylistPage() {
  const route = useRoute();
  const library = usePart('library');
  const key = route.arg ?? '';
  const open = library?.open?.key === key ? library.open : undefined;
  const listed = library?.playlists.find((p) => p.key === key);

  useEffect(() => {
    if (key && library?.open?.key !== key) send('openPlaylist', { key });
  }, [key]);

  const playlist = open ?? listed;
  if (!playlist) return library?.openLoading ? <div style={{ padding: 60, display: 'grid', placeItems: 'center' }}><Spinner /></div> : <Empty icon={<LibraryIcon size={44} />} title="This playlist is not open">It may have been deleted, or the library is still loading.</Empty>;
  const tracks = open?.tracks ?? [];
  const kind = playlistKind(playlist);
  // An artist's page: round, as an artist is shown, with their page on the service and none of a playlist's saving.
  const artist = kind === 'Artist';
  const about = artist && library?.artist?.name === playlist.title ? library.artist : undefined;
  const artistPage = artist ? about?.pageUrl ?? artistPageUrl(playlist.provider, playlist.title, playlist.sourceUrl) : undefined;
  const popular = about && !library?.openLoading ? Math.min(about.popular, tracks.length) : 0;
  return (
    <>
      {about?.banner && <div className="artist-banner" style={{ backgroundImage: `url("${about.banner}")` }} />}
      <div className="hero">
        <Cover url={bigArtwork(about?.picture ?? about?.banner ?? playlist.artworkUrl ?? tracks[0]?.artworkUrl)} round={artist} />
        <div style={{ minWidth: 0 }}>
          <div className="kind">{kind}</div>
          <h1>{playlist.title}</h1>
          <div className="meta">
            <Badge provider={playlist.provider} />
            {playlist.ownerName && playlist.ownerName !== 'Artist' && playlist.ownerName !== providerName[playlist.provider] && <span>{playlist.ownerName}</span>}
            <span>{artist ? `On ${providerName[playlist.provider]} · ` : '· '}{plural(playlist.trackCount ?? tracks.length, artist ? 'song' : 'track')}</span>
            {tracks.length > 0 && <span>· {totalTime(tracks)}</span>}
            {playlist.isPublic != null && <span>· {playlist.isPublic ? <><Globe size={13} /> Public</> : <><Lock size={13} /> Private</>}</span>}
            {about?.followers && <span>· {about.followers}</span>}
          </div>
          {about?.about && <p className="artist-about">{about.about}</p>}
        </div>
      </div>
      <div className="toolbar">
        <button className="play-fab" aria-label="Play" onClick={() => send('playPlaylist', { key: playlist.key })}><Play size={24} fill="currentColor" /></button>
        <button className="button" onClick={() => send('playPlaylist', { key: playlist.key, shuffle: true })}><Shuffle size={16} /> Shuffle</button>
        {artist && <button className="button" onClick={() => send('artistRadio', { name: about?.name ?? playlist.title })}><Radio size={16} /> Radio</button>}
        {/* Bandcamp's and VK's songs are for listening here, and their pages are where they live; see keepsFiles. */}
        {!HOSTED && keepsFiles(playlist.provider) && (
          <button className="button" disabled={!tracks.some(canKeep)} onClick={() => send('download', { tracks: tracks.filter(canKeep) })}><Download size={16} /> Download</button>
        )}
        {artistPage && (
          <button className="button" onClick={() => window.open(artistPage, '_blank', 'noopener')}>
            <ExternalLink size={16} /> On {providerName[playlist.provider]}
          </button>
        )}
        {!artist && !keepsFiles(playlist.provider) && playlist.sourceUrl && (
          <button className="button" onClick={() => window.open(playlist.sourceUrl, '_blank', 'noopener')}>
            <ExternalLink size={16} /> {playlist.provider === 'BANDCAMP' && (kind === 'Album' || kind === 'Single') ? 'Buy it on Bandcamp' : `On ${providerName[playlist.provider]}`}
          </button>
        )}
        {HOSTED && !artist && (library?.playlists.some((p) => p.key === playlist.key)
          ? <button className="button" onClick={() => send('unsavePlaylist', { key: playlist.key })}><BookmarkCheck size={16} /> In your library</button>
          : <button className="button" disabled={!open} onClick={() => send('savePlaylist', { playlist: open })}><BookmarkPlus size={16} /> Save to your library</button>)}
        {playlist.editable && (
          <>
            <button className="button" onClick={() => openDialog(<Prompt title="Rename" hint={`Renamed on ${providerName[playlist.provider]} too.`} initial={playlist.title} submit={(title) => send('renamePlaylist', { key: playlist.key, title })} />)}><Pencil size={16} /> Rename</button>
            <button className="button" onClick={() => send('visibility', { key: playlist.key, public: playlist.isPublic !== true })}>
              {playlist.isPublic ? <><Lock size={16} /> Make private</> : <><Globe size={16} /> Make public</>}
            </button>
            <button className="button danger" onClick={() => openDialog(<Confirm title={`Delete “${playlist.title}”?`} detail={`It is deleted from ${providerName[playlist.provider]}, not only from here.`} action="Delete" danger yes={() => { send('deletePlaylist', { key: playlist.key }); go('/library'); }} />)}><Trash2 size={16} /> Delete</button>
          </>
        )}
        {(library?.openLoading || library?.enriching) && <Spinner />}
      </div>
      {library?.openError && <div className="banner">{library.openError}</div>}
      {/* An artist's page: their most played, their albums and playlists row by row, then the rest of their songs. */}
      {popular > 0 && (
        <>
          <h2 className="shelf-title">Popular</h2>
          <TrackList tracks={tracks.slice(0, popular)} context={{ kind: 'playlist', playlist: open ?? playlist }} />
        </>
      )}
      {about?.rows.map((row) => (
        <Shelf key={row.title} title={row.title}>{row.playlists.map((p) => <PlaylistCard key={p.key} playlist={p} />)}</Shelf>
      ))}
      {(popular > 0 || !!about?.rows.length) && tracks.length > popular && <h2 className="shelf-title">{popular > 0 ? 'More songs' : 'Songs'}</h2>}
      <TrackList tracks={tracks.slice(popular)} context={{ kind: 'playlist', playlist: open ?? playlist }} startIndex={popular} />
    </>
  );
}

/** A playlist kept on the computer. */
export function LocalPage() {
  const route = useRoute();
  const library = usePart('library');
  const id = route.arg ?? '';
  const playlist = library?.local.find((p) => p.id === id);
  const smart = playlist?.smart;
  // A smart one chooses its songs afresh each time it is opened, even from a link.
  useEffect(() => { if (id) send('openLocal', { id }); }, [id]);
  if (!playlist) return <Empty icon={<LibraryIcon size={44} />} title="No such playlist" />;
  return (
    <>
      <div className="hero">
        <Cover url={bigArtwork(playlist.artworkUrl)} />
        <div style={{ minWidth: 0 }}>
          <div className="kind">{smart ? 'Smart playlist' : HOSTED ? (id === 'liked' ? 'Your likes' : 'Playlist') : 'On the computer'}</div>
          <h1>{playlist.title}</h1>
          <div className="meta"><span>{plural(playlist.tracks.length, 'track')}</span>{playlist.tracks.length > 0 && <span>· {totalTime(playlist.tracks)}</span>}</div>
        </div>
      </div>
      <div className="toolbar">
        <button className="play-fab" aria-label="Play" disabled={!playlist.tracks.length} onClick={() => send('playLocal', { id })}><Play size={24} fill="currentColor" /></button>
        <button className="button" onClick={() => send('playLocal', { id, shuffle: true })}><Shuffle size={16} /> Shuffle</button>
        {id !== 'liked' && (
          <>
            {smart && (
              <button className="button" onClick={() => openDialog(<SmartDialog title="Edit rules" initial={smart} making={false} submit={(_, rules) => send('setSmartRules', { localId: id, rules })} />)}>
                <SlidersHorizontal size={16} /> Edit rules
              </button>
            )}
            <button className="button" onClick={() => openDialog(<Prompt title="Rename" initial={playlist.title} submit={(title) => send('renamePlaylist', { localId: id, title })} />)}><Pencil size={16} /> Rename</button>
            <button className="button danger" onClick={() => openDialog(<Confirm title={`Delete “${playlist.title}”?`} action="Delete" danger yes={() => { send('deletePlaylist', { localId: id }); go('/library'); }} />)}><Trash2 size={16} /> Delete</button>
          </>
        )}
      </div>
      {playlist.tracks.length ? <TrackList tracks={playlist.tracks} context={{ kind: 'local', playlist }} /> : <Empty icon={<Plus size={40} />} title={smart ? 'No songs match yet' : 'Nothing in it yet'}>{smart ? 'Its songs come from what you play and your playlists. Play more, or change its rules.' : id === 'liked' ? 'The heart on any track puts it here.' : 'Add tracks from any list with the ⋯ menu.'}</Empty>}
    </>
  );
}
