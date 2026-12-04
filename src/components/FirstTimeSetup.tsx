import { useState } from 'react';
import { send, usePart } from '../live';
import { go } from '../router';
import { cls } from '../util';
import { HOSTED } from '../mode';
import { Switch } from './Common';
import { MOODS } from '../radio';
import { AccountRow } from '../pages/Settings';
import { ARTISTS_WANTED, SETUP_SEARCH_MODES, SETUP_STEPS, SETUP_THEMES, SOUND_PRESETS, setupPath, setupProgress } from '../base/setup';

/**
 * The first-time setup, in place of the page until it is finished or skipped: the steps of base/setup.ts, the quick
 * way or the whole one, each with Back, Next and "Skip setup". The last step plays a first mix of the taste chosen.
 */
export function FirstTimeSetup() {
  const settings = usePart('settings');
  const search = usePart('search');
  const link = usePart('link');
  const [quick, setQuick] = useState(true);
  const [index, setIndex] = useState(0);
  const [artist, setArtist] = useState('');
  const [playlist, setPlaylist] = useState('');
  if (!settings) return null;
  const path = setupPath(quick, HOSTED);
  const step = path[index];
  const { title, about } = SETUP_STEPS.find((s) => s.step === step)!;
  const last = index === path.length - 1;
  const finish = () => send('finishSetup');
  const themes = settings.themes.filter((t) => SETUP_THEMES.includes(t.name));
  const mode = search?.mode ?? 'HYBRID';
  const taste = settings.taste ?? { artists: [], moods: [] };
  const empty = taste.artists.length === 0 && taste.moods.length === 0;
  const start = (way: boolean) => { setQuick(way); setIndex(1); };
  const addArtist = () => { if (artist.trim()) send('tasteArtist', { name: artist.trim() }); setArtist(''); };
  return (
    <div className="setup">
      <div className="setup-card">
        <div className="setup-top">
          <div className="setup-dots">
            {path.map((s, i) => <i key={s} className={cls(i === index && 'now', i <= index && 'past')} />)}
          </div>
          {!last && <button className="button small" onClick={finish}>Skip setup</button>}
        </div>
        <div className="setup-progress">{setupProgress(index, path.length).toUpperCase()}</div>
        <h1>{title}</h1>
        <p className="setup-about">{about}</p>
        {step === 'WELCOME' && (
          <div className="setup-choices">
            <button className="button primary" onClick={() => start(true)}>Quick start — about a minute</button>
            <button className="button" onClick={() => start(false)}>Set it up my way</button>
          </div>
        )}
        {step === 'RESTORE' && <div className="setup-account"><AccountRow /></div>}
        {step === 'LOOK' && (
          <div className="setup-themes">
            {themes.map((t) => (
              <button key={t.name} className={cls('setup-theme', settings.theme === t.name && 'on')} onClick={() => send('theme', { name: t.name })}>
                <span className="setup-swatch"><i style={{ background: t.background }} /><i style={{ background: t.card }} /><i style={{ background: t.accent }} /></span>
                {t.title}
              </button>
            ))}
          </div>
        )}
        {step === 'TASTE' && (
          <>
            <div className="chips setup-chips">
              {MOODS.map((m) => (
                <button key={m.id} className={cls('chip', taste.moods.includes(m.id) && 'on')} onClick={() => send('tasteMood', { mood: m.id })}>{m.label}</button>
              ))}
            </div>
            <form className="setup-field" onSubmit={(e) => { e.preventDefault(); addArtist(); }}>
              <input value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="An artist you love" aria-label="An artist you love" />
              <button className="button" disabled={!artist.trim()}>Add</button>
            </form>
            {taste.artists.length > 0 && (
              <div className="chips setup-chips">
                {taste.artists.map((name) => (
                  <button key={name} className="chip on" title="Take out" onClick={() => send('tasteArtist', { name })}>{name} ✕</button>
                ))}
              </div>
            )}
            {taste.artists.length > 0 && taste.artists.length < ARTISTS_WANTED && (
              <p className="setup-note">{ARTISTS_WANTED - taste.artists.length} more makes a better mix</p>
            )}
          </>
        )}
        {step === 'BRING' && (
          <>
            <form className="setup-field" onSubmit={(e) => { e.preventDefault(); send('keepLink', { url: playlist }); setPlaylist(''); }}>
              <input value={playlist} onChange={(e) => setPlaylist(e.target.value)} placeholder="A playlist link: YouTube, Spotify, SoundCloud…" aria-label="A playlist link" />
              <button className="button" disabled={!playlist.trim() || link?.status === 'opening'}>Bring it in</button>
            </form>
            {link?.status === 'opening' ? <p className="setup-note">Reading the playlist…</p> : link?.message && <p className="setup-note">{link.message}</p>}
            <button className="button" onClick={() => { finish(); go('/settings'); }}>Sign in or import from Spotify — in Settings</button>
          </>
        )}
        {step === 'SOUND' && (
          <div className="setup-list">
            {SOUND_PRESETS.map(([name, label, detail]) => (
              <button key={name} className={cls('setup-option', settings.soundPreset === name && 'on')} onClick={() => send('soundPreset', { name })}>
                <b>{label}</b><span>{detail}</span>
              </button>
            ))}
            <div className="setup-row">
              <div><b>Autoplay</b><span>Songs like the last one, when the queue runs out</span></div>
              <Switch on={settings.autoplay !== false} change={(on) => send('autoplay', { on })} label="Autoplay" />
            </div>
          </div>
        )}
        {step === 'SEARCH' && (
          <div className="chips setup-chips">
            {SETUP_SEARCH_MODES.map(([name, label]) => (
              <button key={name} className={cls('chip', mode === name && 'on')} onClick={() => send('searchMode', { mode: name })}>{label}</button>
            ))}
          </div>
        )}
        {step === 'DONE' && (
          <>
            {!empty && <p className="setup-note">Your mix is made from {[...taste.artists.slice(0, 3), ...taste.moods.map((m) => (MOODS.find((x) => x.id === m)?.label ?? m).toLowerCase())].join(', ')}.</p>}
            {!HOSTED && (
              <div className="setup-row">
                <div><b>Discover weekly</b><span>A playlist of songs you haven’t heard, new every Monday</span></div>
                <Switch on={!!settings.discoverWeekly} change={(on) => send('discoverWeekly', { on })} label="Discover weekly" />
              </div>
            )}
          </>
        )}
        <div className="setup-bottom">
          {index > 0 && <button className="button" onClick={() => setIndex(index - 1)}>Back</button>}
          <span style={{ flex: 1 }} />
          {step !== 'WELCOME' && (
            <button className="button primary" onClick={() => (last ? send('firstMix') : setIndex(index + 1))}>
              {!last ? 'Next' : empty ? 'Start listening' : 'Play my first mix'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
