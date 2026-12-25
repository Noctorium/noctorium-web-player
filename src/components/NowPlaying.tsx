import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Columns3, ExternalLink, RefreshCw, UserPlus } from '../icons';
import { Visualiser } from './Visualiser';
import { send, usePart } from '../live';
import { closeNowPlaying, setPanel, useUi } from '../ui';
import { openArtistOf, opensArtist } from '../artists';
import { bigArtwork, cls, providerName } from '../util';
import { Badge, Cover, Empty, Spinner } from './Common';
import { Controls, LikeButton, SeekBar, usePosition } from './Player';
import { TrackList } from './Tracks';
import { Mic2 } from '../icons';
import { HOSTED } from '../mode';
import { useLooks, useMore } from '../looks';
import { lyricsStyle } from '../pages/MoreSettings';
import { PlaylistLayout } from './PlaylistLayout';
import { VolumeButton } from './Volume';
import { sung } from '../karaoke';
import { useLetters } from '../letters';
import { useCustomise } from '../customise';
import { MotionCanvas } from './Motion';

/** Behind now playing: the blurred cover, or one that moves -- the visualiser, particles, a slow zoom, an aura. */
function Backdrop({ big }: { big?: string }) {
  const { backdrop } = useCustomise();
  const cover = <div className={cls('backdrop', `backdrop-${backdrop.toLowerCase()}`)} style={{ backgroundImage: big ? `url("${big}")` : undefined }} />;
  if (backdrop === 'VISUALISER') return <>{cover}<Visualiser className="np-backdrop-layer" /></>;
  if (backdrop === 'PARTICLES') return <>{cover}<MotionCanvas motion="STARS" withBeat className="np-backdrop-layer" /></>;
  return cover;
}

/** The line being sung, word by word: what has been sung in the accent. */
function Sung({ text, count }: { text: string; count: number }) {
  return <><span className="sung-part">{text.slice(0, count)}</span>{text.slice(count)}</>;
}

/**
 * The record: a large cover over a blur of itself, and beside it what is up next or the lyrics, lit up line by
 * line as they are sung -- the same eight sources the desktop asks, switched right here.
 */
export function NowPlaying() {
  const { nowPlaying } = useLooks();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeNowPlaying(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return nowPlaying === 'PLAYLIST' ? <PlaylistLayout /> : <SideBySide />;
}

/** This page's own now playing screen: the record and its controls, with the queue or the lyrics beside it. */
function SideBySide() {
  const playback = usePart('playback');
  const queue = usePart('queue');
  const { panel } = useUi();
  const looks = useLooks();
  const [showSound, setShowSound] = useState(false);
  const track = playback?.track;

  if (!track) {
    return (
      <div className="now-playing" style={{ gridTemplateColumns: '1fr' }}>
        <button className="round-button np-close" aria-label="Close" onClick={closeNowPlaying}><ChevronDown size={24} /></button>
        <Empty icon={<Mic2 size={42} />} title="Nothing playing">Find something on Home or in Search, and it plays here.</Empty>
      </div>
    );
  }

  const big = bigArtwork(track.artworkUrl);
  const onYouTube = HOSTED && (track.provider === 'YOUTUBE_MUSIC' || track.provider === 'YOUTUBE_VIDEO');
  const upcoming = queue ? queue.tracks : [];
  return (
    <div className="now-playing">
      <Backdrop big={big} />
      <button className="round-button np-close" aria-label="Close" onClick={closeNowPlaying}><ChevronDown size={24} /></button>
      <div className="np-hero">
        {onYouTube
          // YouTube's own player is laid over this spot; see hosted/Stage.tsx.
          ? <div className="cover yt-slot" />
          : showSound
            // The visualiser large, over the cover: the style chosen in Settings, or Bars where that is off.
            ? <div className="cover np-sound"><Visualiser style={looks.visualiser === 'OFF' ? 'BARS' : undefined} /></div>
            : <Cover url={big} />}
        <div className="words">
          <h1>{track.title}</h1>
          <div className="artist">
            {opensArtist(track)
              ? <span className="artist-link" role="link" tabIndex={0} title={`Open ${track.artists[0]?.name ?? track.artistLine}`}
                onClick={() => openArtistOf(track)} onKeyDown={(e) => { if (e.key === 'Enter') openArtistOf(track); }}>{track.artistLine}</span>
              : track.artistLine}
          </div>
          <div className="faint" style={{ fontSize: 13, marginTop: 6, display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center' }}>
            <Badge provider={track.provider} /> {track.album?.title ?? providerName[track.provider]}{playback?.onSpotify ? ' · on Spotify' : ''}
          </div>
        </div>
        <SeekBar playback={playback} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LikeButton size={22} />
          <Controls big />
          {!onYouTube && (
            <button className={cls('round-button', showSound && 'on')} aria-label="Visualiser" aria-pressed={showSound} title="Visualiser"
              onClick={() => setShowSound(!showSound)}><Columns3 size={20} /></button>
          )}
          {!HOSTED && <button className="round-button" aria-label="Follow the artist" title="Follow the artist" onClick={() => send('follow')}><UserPlus size={20} /></button>}
          {/* A phone's player bar has no volume of its own; the booster is reached from here. */}
          <VolumeButton className="show-small" size={20} />
        </div>
        {playback?.status === 'error' && <div className="banner">{playback.error}</div>}
      </div>
      <div className="panel">
        <div className="tabs">
          <button className={cls('chip', panel === 'queue' && 'on')} onClick={() => setPanel('queue')}>Up next</button>
          <button className={cls('chip', panel === 'lyrics' && 'on')} onClick={() => setPanel('lyrics')}>Lyrics</button>
        </div>
        <div className="body">
          {panel === 'queue' ? (
            upcoming.length ? (
              <>
                <TrackList tracks={upcoming} context={{ kind: 'queue' }} compact />
                {/* Then autoplay's songs, dimmer, as the Queue page shows them. */}
                {!HOSTED && !!queue?.suggestions?.length && (
                  <>
                    <div className="faint ellipsis" style={{ fontSize: 13, margin: '14px 4px 6px' }}>Autoplay{queue.suggestionsFrom ? ` · ${queue.suggestionsFrom}` : ''}</div>
                    <TrackList tracks={queue.suggestions} context={{ kind: 'suggestions' }} compact />
                  </>
                )}
              </>
            ) : <Empty icon={<Mic2 size={34} />} title="The queue is empty" />
          ) : (
            <LyricsPanel />
          )}
        </div>
      </div>
    </div>
  );
}

export function LyricsPanel() {
  const playback = usePart('playback');
  const lyrics = usePart('lyrics');
  const position = usePosition(playback);
  const track = playback?.track;
  const box = useRef<HTMLDivElement>(null);
  const look = useMore().lyrics;
  const set = lyricsStyle(look);
  const words = look.highlight === 'WORDS';

  // Asked for when the lyrics are shown, as every Noctorium does: eight sources is a lot to ask for nobody.
  useEffect(() => {
    if (track && lyrics?.trackKey !== track.key) send('lyrics', { track });
  }, [track?.key]);

  const source = lyrics?.sources.find((s) => s.provider === lyrics.selected);
  const lines = source?.lines ?? [];
  const letters = useLetters(lines);
  const active = useMemo(() => {
    if (!source?.synced) return -1;
    let index = -1;
    for (let i = 0; i < lines.length; i++) if ((lines[i].startMs ?? Infinity) <= position) index = i;
    return index;
  }, [source, position]);

  useEffect(() => {
    const element = box.current?.querySelector<HTMLElement>(`[data-line="${active}"]`);
    element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [active]);

  // The Playlist layout keeps its Lyrics tab with nothing playing, and says what it is for rather than "no lyrics".
  if (!track) return <Empty icon={<Mic2 size={34} />} title="Nothing playing">The words of the song playing are shown here, lit up as they are sung.</Empty>;

  return (
    <div>
      <div className="lyrics-sources">
        {lyrics?.sources.map((s) => (
          <button key={s.provider} className={cls('chip', s.provider === lyrics.selected && 'on')}
            disabled={s.status === 'not_found' || s.status === 'searching' || s.status === 'needs_key'}
            title={s.detail ?? s.status}
            onClick={() => send('lyricsProvider', { provider: s.provider })}>
            {s.name}
          </button>
        ))}
        {track && <button className="chip" aria-label="Ask again" onClick={() => send('lyrics', { track, force: true })}><RefreshCw size={13} /></button>}
        {letters.offered && <button className={cls('chip', letters.on && 'on')} aria-pressed={letters.on} title="How the words sound, under each line" onClick={letters.change}>Latin letters</button>}
      </div>
      {letters.failed && <p className="faint" role="status" style={{ fontSize: 12, margin: '4px 14px' }}>The letters could not be fetched.</p>}
      {lyrics?.loading && !lines.length ? (
        <div style={{ display: 'grid', placeItems: 'center', padding: 50 }}><Spinner /></div>
      ) : lines.length ? (
        <div ref={box} className={cls('lyrics', !source?.synced && 'plain', set.className)} style={set.style}>
          {lines.map((line, i) => (
            <p key={i} data-line={i} className={cls(i === active && 'active', i < active && 'sung')}
              onClick={() => { if (source?.synced && line.startMs != null) send('seek', { positionMs: line.startMs }); }}>
              {i === active && words ? <Sung text={line.text} count={sung(line, lines[i + 1]?.startMs, position)} /> : line.text || '♪'}
              {letters.lines?.[i] && <small className="lyrics-letters">{letters.lines[i]}</small>}
            </p>
          ))}
          {source?.attribution && <p className="faint" style={{ fontSize: 12, fontWeight: 400 }}>{source.attribution}</p>}
        </div>
      ) : source?.sourceUrl ? (
        <Empty icon={<ExternalLink size={34} />} title={`${source.name} only links to them`}>
          <a href={source.sourceUrl} target="_blank" rel="noreferrer">Open the lyrics on {source.name}</a>
        </Empty>
      ) : (
        <Empty icon={<Mic2 size={34} />} title="No lyrics for this one">{lyrics?.error ?? 'None of the sources has this track.'}</Empty>
      )}
    </div>
  );
}
