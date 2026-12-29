import { useEffect, useState, type ReactNode } from 'react';
import { live, send, usePart } from '../live';
import { HOSTED } from '../mode';
import { accents } from '../hosted/themes';
import { SETUP_THEMES } from '../base/setup';
import type { Service as Scrobbler } from '../types';
import { SPEEDS, speedName } from '../util';
import { idleOn, setIdle } from './Extra';
import { focusFirst } from './focus';
import { Code, Keyboard, Pick, Pill, Switch } from './pieces';
import { expectPage, Languages, signInHere, SystemSettings, useSystem } from './System';
import { t } from './words';

const Note = ({ children }: { children: ReactNode }) => <p className="note">{children}</p>;

/** Signing in with the phone: the address as a picture to scan, and the code its page asks for. Or here, on the TV. */
function Account({ toStats }: { toStats: () => void }) {
  const account = usePart('account');
  const system = useSystem();
  if (account?.signedIn) {
    return (
      <>
        <Note>{t('Signed in as {0}', account.name || account.username || account.email || '')}</Note>
        <div className="pills">
          <Pill plain onClick={toStats}>{t('Your stats')}</Pill>
          <Pill plain onClick={() => send('signOut', { service: 'noctorium' })}>{t('Sign out')}</Pill>
        </div>
      </>
    );
  }
  if (account?.deviceCode && account.deviceUrl) {
    return (
      <div className="room">
        <Code text={account.deviceUrl} />
        <div>
          <Note>{t('Scan this with your phone, sign in there, and check that it shows this code:')}</Note>
          <div className="big-code">{account.deviceCode}</div>
          <div className="pills">
            {system && <Pill onClick={() => signInHere('noctorium', account.deviceUrl)}>{t('Sign in on this TV instead')}</Pill>}
            <Pill plain onClick={() => send('noctoriumBrowserSignInCancel')}>{t('Cancel')}</Pill>
          </div>
        </div>
      </div>
    );
  }
  return (
    <>
      {account?.message && <p className="bad">{account.message}</p>}
      <Note>{HOSTED ? t('Sign in to listen together and to count what you play.') : t('Sign in and your likes, playlists and listening come along.')}</Note>
      <Pill onClick={() => send('noctoriumBrowserSignIn')}>{t('Sign in')}</Pill>
    </>
  );
}

export function Themes({ all }: { all?: boolean }) {
  const settings = usePart('settings')!;
  const themes = settings.themes.filter((theme) => (all ? theme.name !== 'CUSTOM' : SETUP_THEMES.indexOf(theme.name) >= 0));
  return (
    <div className="row pills">
      {themes.map((theme, i) => (
        <Pill key={theme.name} first={!all && i === 0} on={settings.theme === theme.name} plain onClick={() => send('theme', { name: theme.name })}>
          <i className="swatch" style={{ background: theme.background }} /><i className="swatch" style={{ background: theme.accent }} />{theme.title}
        </Pill>
      ))}
    </div>
  );
}

/** One service: whether it is signed in, and what pressing it does. */
function Service({ name, on, says, busy, press }: { name: string; on: boolean; says?: string; busy?: boolean; press: () => void }) {
  return (
    <button type="button" className="line" onClick={press}>
      <b>{name}{says && <small>{says}</small>}</b><span>{busy ? t('One moment…') : on ? t('Signed in. Press to sign out') : t('Press to sign in')}</span>
    </button>
  );
}

/** A service that asks for a name, a number or a token rather than a sign-in: one line, and the keyboard under it. */
function Typed({ name, says, value, hint, save }: { name: string; says?: string; value?: string; hint: string; save: (text: string) => void }) {
  const [text, setText] = useState<string>();
  return (
    <>
      <button type="button" className="line" onClick={() => (value ? save('') : setText(text == null ? '' : undefined))}>
        <b>{name}{says && <small>{says}</small>}</b><span>{value ? t('{0}. Press to remove', value) : t('Press to set up')}</span>
      </button>
      {text != null && !value && (
        <div className="inside"><p className="quiet">{hint}</p>
          <Keyboard value={text} change={setText} done={() => { if (text.trim()) { save(text.trim()); setText(undefined); } }} doneLabel={t('Save')} placeholder={name} exact />
        </div>
      )}
    </>
  );
}

function Services() {
  const settings = usePart('settings')!;
  const system = useSystem();
  const out = (service: string) => send('signOut', { service });
  /** Its page opens on this TV: YouTube's and SoundCloud's by the system, the others' once Noctorium says where they are. */
  const page = (service: string, command: string) => { if (system) expectPage(service); void send(command); };
  const scrobbler = (service: 'lastfm' | 'librefm', name: string, state: Scrobbler) => (
    <Service name={name} on={state.status === 'connected'} busy={state.status === 'connecting'} says={state.username ?? state.message}
      press={() => (state.status === 'connected' ? out(service) : state.status !== 'awaiting_approval' ? page(service, service)
        : system && state.approvalUrl ? signInHere(service, state.approvalUrl) : send(`${service}Finish`))} />
  );
  const { youtube, soundcloud, spotify, bandcamp, deezer, listenbrainz } = settings;
  return (
    <>
      {system
        ? <Note>{t('The service’s own page opens on this TV. Move with the arrows, and press OK on a box to type in it.')}</Note>
        : <Note>{t('Sign in to YouTube Music and SoundCloud in Noctorium on this computer.')}</Note>}
      <div className="lines">
        {([['youtube', 'YouTube Music', youtube], ['soundcloud', 'SoundCloud', soundcloud]] as const).map(([id, name, state]) => {
          const on = state.status === 'connected' || state.status === 'warning';
          if (!system && !on) return null;
          return <Service key={id} name={name} on={on} busy={state.status === 'checking'} says={state.detail} press={() => (on ? out(id) : signInHere(id))} />;
        })}
        {spotify && !spotify.app && <Typed name="Spotify" hint={t('Spotify wants an app of your own. Make one, free, at developer.spotify.com with this redirect address, then type its client ID here: {0}', 'http://127.0.0.1:8888/noctorium/spotify')} save={(clientId) => send('spotifyApp', { clientId })} />}
        {spotify?.app && <Service name="Spotify" on={spotify.connected} busy={spotify.connecting && !system} says={spotify.account || spotify.message} press={() => (spotify.connected ? out('spotify') : page('spotify', 'spotify'))} />}
        {spotify?.app && !spotify.connected && <Typed name={t('Your Spotify app')} value={spotify.app} hint="" save={() => send('spotifyApp', { clientId: '' })} />}
        {bandcamp && <Typed name="Bandcamp" says={bandcamp.message} value={bandcamp.username} hint={t('The name at the end of your Bandcamp address: bandcamp.com/name')} save={(name) => send('bandcampUsername', { name })} />}
        {deezer && <Typed name="Deezer" says={deezer.message} value={deezer.name || deezer.profileId} hint={t('The number at the end of your profile’s address: deezer.com/profile/number')} save={(profile) => send('deezerProfile', { profile })} />}
      </div>
      <h2>{t('Counting what you play')}</h2>
      <div className="lines">
        {scrobbler('lastfm', 'Last.fm', settings.lastfm)}
        {scrobbler('librefm', 'Libre.fm', settings.librefm)}
        <Typed name="ListenBrainz" says={listenbrainz.message} value={listenbrainz.status === 'connected' ? (listenbrainz.username ?? 'ListenBrainz') : undefined}
          hint={t('Your user token, from listenbrainz.org/settings')} save={(token) => (token ? send('listenbrainz', { token }) : out('listenbrainz'))} />
      </div>
    </>
  );
}

const seconds = (n: number): [number, string] => [n, n ? t('{0} s', n) : t('Off')];
const percent = (n: number): [number, string] => [n, n ? `${n}%` : t('Off')];

function Playing() {
  const s = usePart('settings')!;
  const autoplay = s.autoplay !== false;
  return (
    <>
      <div className="lines">
        <Switch name={t('Similar songs when the queue runs out')} on={autoplay} set={(on) => send('autoplay', { on })} />
        {s.avoidRecent != null && <Switch name={t('Leave out what played lately')} on={s.avoidRecent} set={(on) => send('avoidRecent', { on })} />}
        {s.keepQueue != null && <Switch name={t('Keep the queue when it is turned off')} on={s.keepQueue} set={(on) => send('keepQueue', { on })} />}
        {!HOSTED && <Switch name={t('Skip talking and other parts that are not music')} on={s.skipNonMusic} set={(on) => send('skipNonMusic', { on })} />}
        {!HOSTED && <Switch name={t('Count it in your YouTube history')} on={s.youtubeHistory} set={(on) => send('youtubeHistory', { on })} />}
      </div>
      {autoplay && !!s.autoplaySources?.length && <Pick name={t('Where similar songs come from')} options={s.autoplaySources.map((c) => [c.name, c.title])} value={s.autoplayFrom} set={(source) => send('autoplayFrom', { source })} />}
      {!!s.homePlays?.length && <Pick name={t('After a song picked on Home')} options={s.homePlays.map((c) => [c.name, c.title])} value={s.homePlay} set={(name) => send('homePlay', { name })} />}
      <Pick name={t('Songs you know in a radio')} options={[0, 25, 50, 75].map(percent)} value={s.radioMix ?? 0} set={(to) => send('radioMix', { percent: to })} />
    </>
  );
}

function Sound() {
  const s = usePart('settings')!;
  const playback = usePart('playback');
  return (
    <>
      {!HOSTED && <Pick name={t('Sound')} options={[['BEST', t('Best sound')], ['BALANCED', t('Balanced')], ['SAVE_DATA', t('Save data')]]} value={s.soundPreset} set={(name) => send('soundPreset', { name })} />}
      <Pick name={t('Songs fade into each other')} options={[0, 2, 4, 6, 8, 12].map(seconds)} value={s.crossfade ?? 0} set={(to) => send('crossfade', { seconds: to })} />
      {playback?.volumeBoostAvailable && <Pick name={t('Louder than full volume')} options={[100, 150, 200, 300].map((p) => [p, p === 100 ? t('Off') : `${p}%`])} value={playback.volumeBoostPercent ?? 100} set={(to) => send('boostPercent', { percent: to })} />}
      <Pick name={t('The voice quieter, to sing along')} options={[0, 25, 50, 75, 100].map(percent)} value={s.voiceDown ?? 0} set={(to) => send('voiceDown', { percent: to })} />
      {!HOSTED && <Pick name={t('Speed')} options={SPEEDS.map((n) => [n, speedName(n)])} value={s.playbackSpeed ?? 1} set={(value) => send('speed', { value })} />}
      {s.sleepFade != null && <Pick name={t('Fade out before the sleep timer ends')} options={[0, 10, 30, 60].map(seconds)} value={s.sleepFade} set={(to) => send('sleepFade', { seconds: to })} />}
    </>
  );
}

function Look() {
  const s = usePart('settings')!;
  const [idle, choose] = useState(idleOn);
  return (
    <>
      <h2>{t('Theme')}</h2>
      <Themes all />
      <h2>{t('Accent')}</h2>
      <div className="row pills">
        {s.accents.filter((name) => name !== 'CUSTOM').map((name) => (
          <Pill key={name} on={s.accent === name} plain label={name.toLowerCase()} onClick={() => send('accent', { name })}>
            {(accents as Record<string, string | null | undefined>)[name] ? <i className="swatch alone" style={{ background: (accents as Record<string, string>)[name] }} /> : name === 'THEME' ? t('The theme’s own') : t('From the cover')}
          </Pill>
        ))}
      </div>
      <h2>{t('Language')}</h2>
      <Languages />
      {!HOSTED && <div className="lines"><Switch name={t('A clock and the song after four minutes without a key')} on={idle} set={(on) => { setIdle(on); choose(on); }} /></div>}
    </>
  );
}

function Storage() {
  const s = usePart('settings')!;
  const downloads = usePart('downloads');
  return (
    <>
      <div className="lines">
        <Switch name={t('Keep songs that were played, to start faster next time')} on={s.songCache !== false} set={(on) => send('songCache', { on })} />
      </div>
      {s.songCache !== false && <Pick name={t('How much of the disk they may take')} options={[512, 1024, 2048, 4096].map((mb) => [mb, mb < 1024 ? `${mb} MB` : `${mb / 1024} GB`])} value={s.songCacheMb ?? 1024} set={(mb) => send('songCacheSize', { mb })} />}
      <div className="pills">
        <Pill plain onClick={() => send('songCacheClear').then((problem) => { if (!problem) live.notice(t('The kept songs are deleted'), 'good'); })}>{t('Delete the kept songs')}</Pill>
        {!!downloads?.entries.length && <Sure act={() => send('deleteAllDownloads')}>{t('Delete all downloads')}</Sure>}
      </div>
    </>
  );
}

/** A button for what cannot be undone: it asks once more, in its own place. */
export function Sure({ children, act }: { children: ReactNode; act: () => void }) {
  const [asked, setAsked] = useState(false);
  return <Pill plain onClick={() => { if (asked) act(); setAsked(!asked); }}>{asked ? t('Press again to delete') : children}</Pill>;
}

type SectionId = 'account' | 'services' | 'playing' | 'sound' | 'look' | 'storage' | 'system';
/** Kept outside, so Settings opens where it was left -- and on Services after signing in to one. */
let last: SectionId = 'account';
export const openSettingsAt = (id: SectionId) => { last = id; };

export function Settings({ toStats }: { toStats: () => void }) {
  const settings = usePart('settings')!;
  const system = useSystem();
  const [open, setOpen] = useState(last);
  useEffect(() => { last = open; }, [open]);
  useEffect(focusFirst, []);
  const sections = ([
    ['account', t('Account')], !HOSTED && ['services', t('Services')], ['playing', t('Playing')], ['sound', t('Sound')], ['look', t('Look')],
    !HOSTED && ['storage', t('Storage')], system && ['system', t('System')],
  ] as (false | undefined | [SectionId, string])[]).filter((s): s is [SectionId, string] => !!s);
  return (
    <>
      <h1>{t('Settings')}</h1>
      <div className="row pills tabs">{sections.map(([id, label]) => <Pill key={id} first={open === id} on={open === id} plain onClick={() => setOpen(id)}>{label}</Pill>)}</div>
      <section className="group" key={open}>
        {open === 'account' ? <Account toStats={toStats} /> : open === 'services' ? <Services /> : open === 'playing' ? <Playing /> : open === 'sound' ? <Sound />
          : open === 'look' ? <Look /> : open === 'storage' ? <Storage /> : <SystemSettings />}
      </section>
      <p className="quiet">Noctorium {settings.version}</p>
    </>
  );
}
