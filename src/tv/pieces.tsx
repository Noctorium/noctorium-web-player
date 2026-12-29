import { useEffect, useRef, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { Music2 } from '../icons';
import { live, usePart } from '../live';
import type { Track } from '../types';
import { bigArtwork, cls, formatTime } from '../util';
import { about, type About } from './Menu';
import { t } from './words';

/* The parts the TV's screens share: covers, cards, song lines, the keyboard and a code for the phone. */

export function Cover({ url, size = 300 }: { url?: string; size?: number }) {
  const [bad, setBad] = useState<string[]>([]);
  // The large picture, or the one the service gave where it has no large one.
  const src = [bigArtwork(url, size), url].find((u) => u && !bad.includes(u));
  return (
    <span className="cover">
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBad([...bad, src])} /> : <Music2 size={28} />}
    </span>
  );
}

export function Pill({ children, onClick, on, plain, first, disabled, label }: { children: ReactNode; onClick: () => void; on?: boolean; plain?: boolean; first?: boolean; disabled?: boolean; label?: string }) {
  return <button type="button" className={cls('pill', plain && !on && 'plain')} aria-pressed={on} aria-label={label} data-first={first || undefined} disabled={disabled} onClick={onClick}>{children}</button>;
}

/** A setting that is on or off. */
export function Switch({ name, on, first, set }: { name: string; on: boolean; first?: boolean; set: (on: boolean) => void }) {
  return <button type="button" className="line" aria-pressed={on} data-first={first || undefined} onClick={() => set(!on)}><b>{name}</b><span>{on ? t('On') : t('Off')}</span></button>;
}

/** A setting with a few choices, side by side. */
export function Pick<T extends string | number>({ name, options, value, set }: { name: string; options: [T, string][]; value?: T; set: (value: T) => void }) {
  return <div className="pick"><h2>{name}</h2><div className="row pills">{options.map(([id, label]) => <Pill key={id} plain on={id === value} onClick={() => set(id)}>{label}</Pill>)}</div></div>;
}

export function Card({ url, title, subtitle, round, first, menu, onClick }: { url?: string; title: string; subtitle?: string; round?: boolean; first?: boolean; menu?: About; onClick: () => void }) {
  return (
    <button type="button" ref={menu && about(menu)} className={cls('card', round && 'round')} data-first={first || undefined} onClick={onClick}>
      <Cover url={url} />
      <b>{title}</b>
      {subtitle && <small>{subtitle}</small>}
    </button>
  );
}

export function Row({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="shelf">
      <h2>{title}</h2>
      {subtitle && <p className="quiet">{subtitle}</p>}
      <div className="row">{children}</div>
    </section>
  );
}

export function Song({ number, track, note, on, first, menu, onClick, onFocus }: { number: string; track: Track; note?: string; on?: boolean; first?: boolean; menu?: Omit<About, 'track'>; onClick: () => void; onFocus?: () => void }) {
  return (
    <button type="button" ref={about({ ...menu, track })} className={cls('song', on && 'on')} data-first={first || undefined} onClick={onClick} onFocus={onFocus}>
      <span className="number">{number}</span>
      <Cover url={track.artworkUrl} size={120} />
      <span className="words"><b>{track.title}</b><small>{[note, track.artistLine].filter(Boolean).join(' · ')}</small></span>
      {track.durationMs ? <span>{formatTime(track.durationMs)}</span> : null}
    </button>
  );
}

/**
 * How many of a long list to draw: a start, and more as the remote nears the end of it. A TV is slow, and a playlist can
 * be thousands long.
 */
export function useSome(start = 60) {
  const [count, setCount] = useState(start);
  return { count, near: (index: number) => { if (index > count - 20) setCount(count + 60); } };
}

/** Where the song is now, moved on between what Noctorium says; four times a second is enough for a TV's bar and lyrics. */
export function usePosition(): number {
  const playback = usePart('playback');
  const [, tick] = useState(0);
  const playing = playback?.status === 'playing';
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [playing]);
  if (!playback) return 0;
  const moved = playing ? performance.now() - live.playbackAt : 0;
  return Math.min(playback.positionMs + moved, playback.durationMs || Infinity);
}

/** An address as a QR code, dark on light as a phone's camera reads best. */
export function Code({ text }: { text: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let current = true;
    QRCode.toString(text, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((made) => { if (current) setSvg(made); }, () => {});
    return () => { current = false; };
  }, [text]);
  return <div className="code" role="img" aria-label={text} dangerouslySetInnerHTML={{ __html: svg }} />;
}

const PAGES = {
  en: 'abcdefghijklmnopqrstuvwxyz',
  ru: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
  signs: '.,-_!?@#$%&*+=/\\:;\'"()[]{}<>~^|`',
};

/**
 * Letters to type with the remote, and a real keyboard's as well while it shows. [exact]: a password or a code, with
 * capitals and signs, and no Russian letters.
 */
export function Keyboard({ value, change, done, doneLabel, placeholder, exact, hidden }: { value: string; change: (value: string) => void; done: () => void; doneLabel: string; placeholder: string; exact?: boolean; hidden?: boolean }) {
  const [page, setPage] = useState<keyof typeof PAGES>('en');
  const [capital, setCapital] = useState(false);
  // Kept beside the page's state, which is a moment behind when keys come fast.
  const now = useRef(value);
  now.current = value;
  const put = (next: string) => { now.current = next; change(next); };
  const latest = useRef(put);
  latest.current = put;
  useEffect(() => {
    const type = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'Backspace') { e.preventDefault(); latest.current(now.current.slice(0, -1)); }
      // Space presses the button the remote is on, unless something is being typed already.
      else if (e.key.length === 1 && (e.key !== ' ' || now.current)) { e.preventDefault(); latest.current(now.current + e.key); }
    };
    window.addEventListener('keydown', type);
    return () => window.removeEventListener('keydown', type);
  }, []);
  const key = (label: string, press: () => void, name = label, wide = false) => (
    <button type="button" key={name} aria-label={name} className={cls('key', wide && 'wide')} data-first={(name === 'a' && !value) || undefined} onClick={press}>{label}</button>
  );
  return (
    <div className="keyboard" data-typing>
      <div className={cls('typed', !value && 'quiet')}>{value ? (hidden ? '•'.repeat(value.length) : value) : placeholder}<i /></div>
      <div className="keys">
        {`${PAGES[page]}1234567890`.split('').map((c) => { const said = capital ? c.toUpperCase() : c; return key(said, () => change(value + said), c); })}
      </div>
      <div className="keys">
        {key(t('Space'), () => change(`${value} `), t('Space'), true)}
        {key('⌫', () => change(value.slice(0, -1)), t('Delete a letter'), true)}
        {exact && key(capital ? 'abc' : 'ABC', () => setCapital(!capital), t('Capital letters'), true)}
        {exact
          ? key(page === 'signs' ? 'abc' : '!?#', () => setPage(page === 'signs' ? 'en' : 'signs'), t('Signs'), true)
          : key(page === 'ru' ? 'ABC' : 'АБВ', () => setPage(page === 'ru' ? 'en' : 'ru'), t('Other letters'), true)}
        {value && key(t('Clear'), () => change(''), t('Clear'), true)}
        <button type="button" className="key wide done" data-first={!!value || undefined} onClick={done}>{doneLabel}</button>
      </div>
    </div>
  );
}
