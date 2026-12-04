import { useEffect, useState } from 'react';
import { ListPlus, Mic2, Play } from '../icons';
import { send } from '../live';
import { closeDialog, openDialog } from '../ui';
import { HOSTED } from '../mode';
import { Cover, Dialog, Spinner } from './Common';
import type { Track } from '../types';
import { downsample, SONG_FIND_RATE } from '../songFind';

/*
 * Song Find: twelve seconds of what the microphone hears, at 16 kHz, sent to the player's own server, which makes
 * Shazam's fingerprint of it (only that goes to Shazam) and answers with the song and what to play for it.
 */

const SECONDS = 12;

interface FoundSong { title: string; artist: string; album?: string; year?: string; cover?: string; page?: string }
type Finding = { at: 'listening'; heard: number } | { at: 'asking' } | { at: 'found'; song: FoundSong; track?: Track } | { at: 'none' } | { at: 'error'; why: string };

async function listen(heard: (seconds: number) => void): Promise<Int16Array> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const context = new AudioContext();
  try {
    const source = context.createMediaStreamSource(stream);
    // shortcut: ScriptProcessorNode is deprecated but everywhere and needs no worklet file; move to an AudioWorklet if browsers drop it.
    const node = context.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    let length = 0;
    await new Promise<void>((done) => {
      node.onaudioprocess = (event) => {
        const chunk = event.inputBuffer.getChannelData(0);
        chunks.push(Float32Array.from(chunk));
        length += chunk.length;
        heard(length / context.sampleRate);
        if (length >= context.sampleRate * SECONDS) done();
      };
      source.connect(node);
      node.connect(context.destination);
    });
    node.disconnect();
    const all = new Float32Array(length);
    let at = 0;
    for (const chunk of chunks) { all.set(chunk, at); at += chunk.length; }
    return downsample(all, context.sampleRate).subarray(0, SONG_FIND_RATE * SECONDS);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    void context.close();
  }
}

async function identify(samples: Int16Array): Promise<{ song?: FoundSong; track?: Track; error?: string }> {
  const response = await fetch(HOSTED ? '/api/music?op=songfind' : '/api/songfind', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: samples.slice().buffer,
  });
  return response.json().catch(() => ({ error: `The server answered ${response.status}` }));
}

function SongFindDialog() {
  const [finding, setFinding] = useState<Finding>({ at: 'listening', heard: 0 });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let gone = false;
    setFinding({ at: 'listening', heard: 0 });
    listen((heard) => { if (!gone) setFinding({ at: 'listening', heard }); })
      .then((samples) => { if (!gone) setFinding({ at: 'asking' }); return identify(samples); })
      .then((reply) => { if (!gone) setFinding(reply.error ? { at: 'error', why: reply.error } : reply.song ? { at: 'found', song: reply.song, track: reply.track } : { at: 'none' }); })
      .catch((error: Error) => {
        if (!gone) setFinding({ at: 'error', why: error.name === 'NotAllowedError' ? 'Noctorium may not use the microphone. Allow it in the browser to find songs.' : error.message || 'The microphone could not be used' });
      });
    return () => { gone = true; };
  }, [round]);
  const again = <button className="button" onClick={() => setRound(round + 1)}>Try again</button>;
  const done = finding.at !== 'listening' && finding.at !== 'asking';
  return (
    <Dialog title="Song Find" buttons={<>{done && again}<button className="button" onClick={closeDialog}>Close</button></>}>
      {finding.at === 'listening' && <p className="muted"><Mic2 size={18} /> Listening… {Math.min(SECONDS, Math.floor(finding.heard))} of {SECONDS} seconds. Hold the device near the music.</p>}
      {finding.at === 'asking' && <p className="muted"><Spinner /> Asking Shazam…</p>}
      {finding.at === 'none' && <p>No song was recognised. Try again closer to the music.</p>}
      {finding.at === 'error' && <p>{finding.why}</p>}
      {finding.at === 'found' && (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ width: 96, flex: 'none' }}><Cover url={finding.song.cover} /></div>
          <div style={{ minWidth: 0 }}>
            <h2 className="ellipsis" style={{ margin: 0 }}>{finding.song.title}</h2>
            <div className="muted ellipsis">{finding.song.artist}</div>
            {(finding.song.album || finding.song.year) && <div className="faint ellipsis">{[finding.song.album, finding.song.year].filter(Boolean).join(' · ')}</div>}
            {finding.track ? (
              <div className="chips" style={{ marginTop: 10 }}>
                <button className="chip on" onClick={() => { send('play', { track: finding.track, list: [finding.track], origin: 'SEARCH' }); closeDialog(); }}><Play size={14} /> Play</button>
                <button className="chip" onClick={() => { send('addToQueue', { track: finding.track }); closeDialog(); }}><ListPlus size={14} /> Add to queue</button>
              </div>
            ) : <p className="faint">Not found to play.</p>}
          </div>
        </div>
      )}
    </Dialog>
  );
}

/** The button at the top right of Search; hidden where the page cannot use a microphone. */
export function SongFindButton() {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  return (
    <button className="chip" style={{ marginLeft: 'auto' }} title="Find the song that is playing near you" onClick={() => openDialog(<SongFindDialog />)}>
      <Mic2 size={15} /> Song Find
    </button>
  );
}
