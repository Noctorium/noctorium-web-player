import { useEffect, useRef, useState } from 'react';
import { live, send, usePart } from '../live';
import { HOSTED } from '../mode';
import { fetchStats, type AccountStats } from '../pages/Stats';
import { cls } from '../util';
import { Cover, Pill, Switch } from './pieces';
import { PhoneRemote, useSystem } from './System';
import { t } from './words';

/* The TV's smaller pages: the other devices, the listener's figures, and what shows while nobody is pressing anything. */

/** The listener's other Noctoriums: the phone that works this one, and playing on another. */
export function Devices({ toSettings }: { toSettings: () => void }) {
  const connect = usePart('connect');
  const settings = usePart('settings');
  const account = usePart('account');
  const system = useSystem();
  const on = connect?.enabled ?? settings?.connectEnabled ?? false;
  return (
    <>
      <h1>{t('Devices')}</h1>
      <p className="note">{t('Use your phone as the remote for the music here, or play it on another device. Every device needs Noctorium and your Noctorium account.')}</p>
      <div className="lines">
        {system ? <PhoneRemote /> : <Switch first name={t('Let my other devices work this one')} on={on} set={(to) => send('connect', { on: to })} />}
      </div>
      {!account?.signedIn && <><p className="note">{t('Sign in to your Noctorium account first.')}</p><Pill onClick={toSettings}>{t('Open Settings')}</Pill></>}
      {on && account?.signedIn && (
        <section className="shelf">
          <h2>{t('Your other devices')}</h2>
          <p className="quiet">{t('This one is called {0}. On your phone, open Noctorium, then Connect, and choose it.', connect?.thisDevice || 'Noctorium')}</p>
          {connect?.controlledBy && <p className="note">{t('{0} is the remote now.', connect.controlledBy)}</p>}
          <div className="lines">
            {connect?.target && <button type="button" className="line" onClick={() => send('bringBack')}><b>{t('Playing on {0}', connect.target.name)}</b><span>{t('Bring it back here')}</span></button>}
            {connect?.devices.filter((d) => d.id !== connect.target?.id).map((d) => (
              <button type="button" key={d.id} className="line" disabled={connect.busy} onClick={() => send('playOn', { id: d.id })}><b>{d.name}</b><span>{t('Play there')}</span></button>
            ))}
          </div>
          {!connect?.devices.length && <p className="note">{t('No other device found on this network yet.')}</p>}
        </section>
      )}
    </>
  );
}

const RANGES: [string, () => string][] = [['7d', () => t('7 days')], ['30d', () => t('30 days')], ['365d', () => t('A year')], ['all', () => t('All time')]];

export function Stats({ find, toSettings }: { find: (text: string) => void; toSettings: () => void }) {
  const signedIn = !!usePart('account')?.signedIn;
  const [range, setRange] = useState('30d');
  const [stats, setStats] = useState<AccountStats | null>();
  useEffect(() => {
    let current = true;
    setStats(undefined);
    if (signedIn) void fetchStats(range).then((s) => { if (current) setStats(s); });
    return () => { current = false; };
  }, [range, signedIn]);
  if (!signedIn) return <><h1>{t('Your stats')}</h1><p className="note">{t('They come from your Noctorium account: every song you play on any device signed in to it.')}</p><Pill first onClick={toSettings}>{t('Open Settings')}</Pill></>;
  const minutes = Math.floor((stats?.msPlayed ?? 0) / 60_000);
  const most = Math.max(1, ...(stats?.hourly.map((h) => h.minutes) ?? []));
  return (
    <>
      <h1>{t('Your stats')}</h1>
      <div className="pills">{RANGES.map(([id, label], i) => <Pill key={id} first={i === 0} plain on={range === id} onClick={() => setRange(id)}>{label()}</Pill>)}</div>
      {!stats && <p className="note">{stats === null ? t('Your stats could not be reached. Try again in a moment.') : t('Loading…')}</p>}
      {stats && (
        <>
          <div className="tiles">
            {([[stats.streams, t('Songs played')], [minutes < 60 ? t('{0} min', minutes) : t('{0} h {1} min', Math.floor(minutes / 60), minutes % 60), t('Listened')],
              [stats.artists, t('Artists')], [stats.streak.current, t('Days in a row')]] as const).map(([value, label]) => <div key={label}><b>{value}</b><small>{label}</small></div>)}
          </div>
          <section className="shelf"><h2>{t('Hour of the day')}</h2>
            <div className="hours">{stats.hourly.map((h) => <div key={h.hour}><i style={{ height: `${Math.max(2, (h.minutes / most) * 100)}%` }} /><small>{h.hour % 6 === 0 ? h.hour : ''}</small></div>)}</div>
          </section>
          <Top title={t('Top songs')} lines={stats.topTracks.map((s) => [s.title, s.artist, s.streams])} find={find} />
          <Top title={t('Top artists')} lines={stats.topArtists.map((a) => [a.artist, '', a.streams])} find={find} />
        </>
      )}
    </>
  );
}

/** The most played, each looked for when pressed. */
function Top({ title, lines, find }: { title: string; lines: [string, string, number][]; find: (text: string) => void }) {
  if (!lines.length) return null;
  return (
    <section className="shelf"><h2>{title}</h2>
      {lines.map(([name, by, plays], i) => (
        <button type="button" className="song" key={i} onClick={() => find(`${name} ${by}`.trim())}>
          <span className="number">{i + 1}</span><span className="words"><b>{name}</b>{by && <small>{by}</small>}</span><span>{t('Played {0} times', plays)}</span>
        </button>
      ))}
    </section>
  );
}

const IDLE_MS = 4 * 60_000;
const KEPT = 'noctorium.tv.idle';
export const idleOn = () => { try { return localStorage.getItem(KEPT) !== 'off'; } catch { return true; } };
export const setIdle = (on: boolean) => { try { localStorage.setItem(KEPT, on ? 'on' : 'off'); } catch { /* On, then. */ } };

/**
 * After four minutes without a key: the song or only the time, dark, and somewhere else every few seconds, so that
 * nothing burns into the screen. Any key brings the page back and does nothing else. A Samsung TV has its own.
 */
export function Idle() {
  const track = usePart('playback')?.track;
  const playing = usePart('playback')?.status === 'playing';
  const [idle, setNow] = useState(false);
  const [, tick] = useState(0);
  const isIdle = useRef(false);
  isIdle.current = idle;
  useEffect(() => {
    if (HOSTED) return;
    let timer = 0;
    const again = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { if (idleOn()) setNow(true); }, IDLE_MS); };
    const used = (e: Event) => {
      again();
      if (!isIdle.current) return;
      setNow(false);
      if (e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    const events = ['keydown', 'mousemove', 'mousedown'];
    events.forEach((name) => window.addEventListener(name, used, true));
    again();
    return () => { window.clearTimeout(timer); events.forEach((name) => window.removeEventListener(name, used, true)); };
  }, []);
  useEffect(() => {
    if (!idle) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 12_000);
    return () => window.clearInterval(timer);
  }, [idle]);
  if (!idle) return null;
  const at = (step: number, room: number) => `${Math.round(((Math.floor(live.playbackAt + Date.now() / 12_000) * step) % 97) / 97 * room)}%`;
  return (
    <div className="idle">
      <div className={cls(playing && 'with-song')} style={{ left: at(37, 45), top: at(53, 60) }}>
        {playing && track && <Cover url={track.artworkUrl} size={480} />}
        <div>
          <time>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
          {playing && track && <><b>{track.title}</b><small>{track.artistLine}</small></>}
        </div>
      </div>
    </div>
  );
}
