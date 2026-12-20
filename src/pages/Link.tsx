import { useState } from 'react';
import { Link2 } from '../icons';
import { send, usePart } from '../live';

/** Noctorium's Paste link page: a link plays as soon as it is pasted, or on Enter when typed. */
export function LinkPage() {
  const link = usePart('link');
  const [text, setText] = useState('');
  const open = (value: string) => {
    const v = value.trim();
    if (v) void send('openLink', { text: v });
  };
  return (
    <div className="link-page">
      <h1 className="page-title">Paste a link</h1>
      <p className="muted">
        A song, an album or a playlist from YouTube Music, YouTube, SoundCloud, Bandcamp, Spotify, VK, Apple Music, Deezer
        or Tidal. It plays as soon as it is pasted.
      </p>
      <form className="searchbox link-box" onSubmit={(e) => { e.preventDefault(); open(text); }}>
        <Link2 size={18} />
        <input
          autoFocus value={text} aria-label="Link" placeholder="https://music.youtube.com/watch?v=…"
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text').trim();
            if (!/^https?:\/\//.test(pasted)) return;
            e.preventDefault();
            setText(pasted);
            open(pasted);
          }}
        />
        <button className="button small primary" type="submit">Play</button>
      </form>
      {link?.message && <p className="muted">{link.message}</p>}
    </div>
  );
}
