import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { live, send, usePart } from '../live';
import { NoctoriumMark } from '../components/Mark';
import { Keyboard, Pill, Switch } from './pieces';
import { setLanguage, startIn, t, useLanguage, type Language } from './words';

/*
 * Noctorium TV OS, as its page sees it: noctorium-tv-system, the small service beside Noctorium on the same machine,
 * which does what a page cannot -- Wi-Fi, sound, updates, turning off, and installing from the USB stick. It listens on
 * this machine alone and answers only to the key the page is opened with, after the #. Anywhere else there is no key,
 * and none of this shows.
 */

interface Status { version: string; live: boolean; arch: string; online: boolean; wifi?: { ssid: string; signal: number }; language: Language; timezone: string }
interface Network { ssid: string; signal: number; secure: boolean; connected: boolean }
interface Choice { id: string; name: string; selected: boolean }
interface Device { address: string; name: string; paired: boolean; connected: boolean }
interface Disk { path: string; kind?: 'usb' | 'card' | 'inside'; name: string; size: number; contents: string; fingerprint: string }
interface Install { state: 'idle' | 'working' | 'done' | 'failed'; step: string; percent: number; error?: string }
interface Update { current: string; newest?: string; state: string }

const KEPT = 'noctorium.tv.system';
const key = (() => {
  if (typeof location === 'undefined') return '';
  const given = /[#&]system=([\w-]+)/.exec(location.hash)?.[1];
  try {
    if (given) sessionStorage.setItem(KEPT, given);
    return given ?? sessionStorage.getItem(KEPT) ?? '';
  } catch { return given ?? ''; }
})();

async function ask<T>(path: string, body?: object): Promise<T> {
  const reply = await fetch(`http://127.0.0.1:7301${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Noctorium-Key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error(t('The system did not answer. Try again.')); });
  const said = await reply.json().catch(() => ({}));
  if (!reply.ok || said.error) throw new Error(said.error ?? t('The system did not answer. Try again.'));
  return said as T;
}

let status: Status | undefined;
const listeners = new Set<() => void>();
async function refresh() {
  const said = await ask<Status>('/status').catch(() => undefined);
  if (said && !status) startIn(said.language);
  if (said && JSON.stringify(said) !== JSON.stringify(status)) { status = said; listeners.forEach((l) => l()); }
}
if (key) { void refresh(); setInterval(refresh, 10_000); }

/** The system the page is on, or nothing where there is none to ask. */
export const useSystem = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => status);

/** Something of the system's, asked again after a change and every [every] milliseconds, with what went wrong last. */
function useAsked<T>(path: string, every = 0) {
  const [said, setSaid] = useState<T>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const again = useCallback(() => ask<T>(path).then((v) => { setSaid(v); }, (e: Error) => setError(e.message)), [path]);
  useEffect(() => {
    void again();
    if (!every) return;
    const timer = window.setInterval(again, every);
    return () => window.clearInterval(timer);
  }, [again, every]);
  const change = async (to: string, body: object) => {
    setBusy(true);
    setError(undefined);
    try { await ask(to, body); await again(); void refresh(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  return { said, error, busy, change };
}

/** Opens a service's sign-in page over the whole screen. This page goes, and comes back with takeSignIn. */
export const signInHere = (service: string, url?: string) => ask('/signin', { service, ...(url ? { url } : {}) }).catch((e: Error) => live.notice(e.message, 'bad'));

let expected: { service: string; until: number } | undefined;
/** The page Noctorium asks for next is [service]'s, pressed for here; any other is not this screen's to open. */
export const expectPage = (service: string) => { expected = { service, until: Date.now() + 20_000 }; };
export function pageGiven(url: string) {
  if (key && expected && Date.now() < expected.until) void signInHere(expected.service, url);
  expected = undefined;
}

/** What came of a sign-in this page went away for: its cookies are Noctorium's, and [back] opens the settings again. */
export async function takeSignIn(back: (service: string) => void) {
  for (let tries = 0; key && tries < 30; tries++) {
    const said = await ask<{ state: string; service: string; cookies?: string }>('/signin').catch(() => undefined);
    if (!said || said.state === 'none') return;
    if (said.state !== 'waiting') {
      back(said.service);
      if (said.cookies) await send('cookies', { service: said.service, text: said.cookies });
      if (said.service === 'lastfm' || said.service === 'librefm') void send(`${said.service}Finish`);
      await ask('/signin/seen', {}).catch(() => undefined);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

interface Wall { on: boolean; phone: boolean; blocked: number }

/** The phone as the remote: Noctorium answers it, and the firewall lets it in. Both or neither. */
export function PhoneRemote() {
  const { said, error, change } = useAsked<Wall>('/firewall', 10_000);
  const answers = usePart('settings')?.connectEnabled;
  const set = async (on: boolean) => { if (await change('/firewall', { phone: on })) void send('connect', { on }); };
  return (
    <>
      <Switch first name={t('Phone as the remote')} on={!!said?.phone && !!answers} set={set} />
      {error && <p className="bad">{error}</p>}
    </>
  );
}

function Firewall() {
  const { said } = useAsked<Wall>('/firewall', 5000);
  return (
    <>
      {said && <p className="note">{said.on ? t('The firewall is on. Nothing on your network or the internet can connect to this TV.') : t('The firewall is off. Restart to turn it on again.')}{said.on && said.phone ? ` ${t('Only your own devices on the home network are let in, to work the music.')}` : ''}</p>}
      <PhoneRemote />
      {said && <p className="quiet">{t('Turned away since the start: {0}', said.blocked)}</p>}
    </>
  );
}

export function chooseLanguage(to: Language) {
  setLanguage(to);
  if (key) void ask('/language', { language: to }).then(refresh, () => undefined);
}

export function Languages({ first }: { first?: boolean }) {
  const now = useLanguage();
  return (
    <div className="pills">
      <Pill first={first && now === 'en'} on={now === 'en'} plain onClick={() => chooseLanguage('en')}>English</Pill>
      <Pill first={first && now === 'ru'} on={now === 'ru'} plain onClick={() => chooseLanguage('ru')}>Русский</Pill>
    </div>
  );
}

export function Wifi({ connected }: { connected?: () => void }) {
  const { said, error, busy, change } = useAsked<{ networks: Network[] }>('/wifi', 8000);
  const [chosen, setChosen] = useState<Network>();
  const [password, setPassword] = useState('');
  const connect = async (network: Network, secret?: string) => {
    if (await change('/wifi/connect', { ssid: network.ssid, ...(secret ? { password: secret } : {}) })) {
      setChosen(undefined);
      setPassword('');
      connected?.();
    }
  };
  if (busy) return <p className="note">{t('Connecting…')}</p>;
  if (chosen) {
    return (
      <>
        <p className="note">{t('Password for {0}', chosen.ssid)}</p>
        {error && <p className="bad">{error}</p>}
        <Keyboard value={password} change={setPassword} done={() => connect(chosen, password)} doneLabel={t('Connect')} placeholder={t('Password')} exact />
        <Pill plain onClick={() => { setChosen(undefined); setPassword(''); }}>{t('Choose another network')}</Pill>
      </>
    );
  }
  return (
    <div className="lines">
      {error && <p className="bad">{error}</p>}
      {!said && !error && <p className="note">{t('Looking for networks…')}</p>}
      {said && !said.networks.length && <p className="note">{t('No Wi-Fi networks found. A network cable works too.')}</p>}
      {said?.networks.map((n, i) => (
        <button type="button" key={n.ssid} className="line" data-first={i === 0 || undefined}
          onClick={() => (n.connected ? change('/wifi/forget', { ssid: n.ssid }) : n.secure ? setChosen(n) : connect(n))}>
          <b>{n.ssid}</b><span>{n.connected ? t('Connected. Press to forget') : n.secure ? t('Needs a password') : t('Open')} · {n.signal}%</span>
        </button>
      ))}
    </div>
  );
}

function Choices({ path, field, none }: { path: string; field: 'outputs' | 'modes'; none: string }) {
  const { said, error, change } = useAsked<Record<string, Choice[]>>(path);
  const list = said?.[field];
  return (
    <>
      {error && <p className="bad">{error}</p>}
      {list && !list.length && <p className="note">{none}</p>}
      <div className="pills">{list?.map((c, i) => <Pill key={c.id} first={i === 0} on={c.selected} plain onClick={() => change(path, { id: c.id })}>{c.name}</Pill>)}</div>
    </>
  );
}

function Bluetooth() {
  const { said, error, busy, change } = useAsked<{ devices: Device[] }>('/bluetooth', 5000);
  return (
    <div className="lines">
      <div className="pills"><Pill first disabled={busy} onClick={() => change('/bluetooth/scan', {})}>{busy ? t('Searching…') : t('Search for devices')}</Pill></div>
      {error && <p className="bad">{error}</p>}
      {said?.devices.map((d) => (
        <button type="button" key={d.address} className="line" onClick={() => change(d.paired ? '/bluetooth/remove' : '/bluetooth/pair', { address: d.address })}>
          <b>{d.name || d.address}</b><span>{d.connected ? t('Connected. Press to forget') : d.paired ? t('Known. Press to forget') : t('Press to connect')}</span>
        </button>
      ))}
    </div>
  );
}

function Updates() {
  const { said, error, busy, change } = useAsked<Update>('/update', 5000);
  const newer = said?.newest && said.newest !== said.current;
  return (
    <>
      <p className="note">{said ? (newer ? t('Version {0} is ready', said.newest!) : t('Version {0}, the newest there is', said.current)) : t('Looking…')}</p>
      {error && <p className="bad">{error}</p>}
      {newer && <Pill first disabled={busy} onClick={() => change('/update', {})}>{busy ? t('Updating…') : t('Update now')}</Pill>}
    </>
  );
}

const SECTIONS: [string, string, () => ReactNode][] = [
  ['wifi', 'Wi-Fi', () => <Wifi />],
  ['sound', 'Sound output', () => <Choices path="/sound" field="outputs" none={t('No sound output found.')} />],
  ['bluetooth', 'Bluetooth', () => <Bluetooth />],
  ['screen', 'Screen size', () => <Choices path="/screen" field="modes" none={t('This screen has one size.')} />],
  ['firewall', 'Firewall', () => <Firewall />],
  ['update', 'Updates', () => <Updates />],
];

/** What the system's section headings say, spelled out so that each is seen to be translated. */
const heading = (name: string) => ({ 'Wi-Fi': t('Wi-Fi'), 'Sound output': t('Sound output'), Bluetooth: t('Bluetooth'), 'Screen size': t('Screen size'), Firewall: t('Firewall'), Updates: t('Updates') })[name] ?? name;

const power = (action: 'restart' | 'off') => ask('/power', { action }).catch((e: Error) => live.notice(e.message, 'bad'));

export function SystemSettings() {
  const system = useSystem();
  const [open, setOpen] = useState<string>();
  if (!system) return null;
  return (
    <>
      <div className="lines">
        {SECTIONS.map(([id, name, Body]) => (
          <div key={id}>
            <button type="button" className="line" aria-expanded={open === id} onClick={() => setOpen(open === id ? undefined : id)}>
              <b>{heading(name)}</b><span>{id === 'wifi' ? (system.wifi?.ssid ?? (system.online ? t('Network cable') : t('Not connected'))) : ''}</span>
            </button>
            {open === id && <div className="inside">{Body()}</div>}
          </div>
        ))}
      </div>
      <div className="pills">
        <Pill plain onClick={() => power('restart')}>{t('Restart')}</Pill>
        <Pill plain onClick={() => power('off')}>{t('Turn off')}</Pill>
      </div>
      <p className="quiet">Noctorium TV OS {system.version} · {t('based on Debian')}</p>
    </>
  );
}

const size = (bytes: number) => (bytes >= 1e12 ? `${(bytes / 1e12).toFixed(1)} TB` : `${Math.round(bytes / 1e9)} GB`);

/** A button that acts only once OK has been held for three seconds: what it does cannot be undone. */
function Hold({ children, act }: { children: ReactNode; act: () => void }) {
  const [since, setSince] = useState(0);
  const timer = useRef(0);
  const start = () => {
    if (timer.current) return;
    setSince(Date.now());
    timer.current = window.setTimeout(() => { timer.current = 0; setSince(0); act(); }, 3000);
  };
  const stop = () => { window.clearTimeout(timer.current); timer.current = 0; setSince(0); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button type="button" className={since ? 'pill hold holding' : 'pill hold'} onKeyDown={(e) => { if (e.key === 'Enter' || e.keyCode === 13) start(); }}
      onKeyUp={stop} onBlur={stop} onMouseDown={start} onMouseUp={stop} onMouseLeave={stop}>
      <i /><span>{children}</span>
    </button>
  );
}

const kinds = { usb: () => t('USB stick or disk'), card: () => t('SD card'), inside: () => t('Disk in this computer') };
const onMove = (disk: Disk) => disk.kind === 'usb' || disk.kind === 'card';

type Step = 'language' | 'wifi' | 'choose' | 'disk' | 'warning' | 'progress';

/** What the USB stick starts with: the language, the network, and trying Noctorium or installing it on a disk. */
export function Start({ system, tryIt }: { system: Status; tryIt: () => void }) {
  useLanguage();
  const [step, setStep] = useState<Step>('language');
  const [disk, setDisk] = useState<Disk>();
  const [error, setError] = useState<string>();
  const install = async () => {
    try {
      await ask('/install', { disk: disk!.path, fingerprint: disk!.fingerprint, language: system.language, timezone: system.timezone });
      setStep('progress');
    } catch (e) { setError((e as Error).message); setStep('disk'); }
  };
  return (
    <main className="page setup" key={step}>
      <div className="brand"><NoctoriumMark /> Noctorium TV OS</div>
      {step === 'language' && (
        <>
          <h1>{t('Choose your language')}</h1>
          <Languages first />
          <div className="pills"><Pill onClick={() => setStep(system.online ? 'choose' : 'wifi')}>{t('Next')}</Pill></div>
        </>
      )}
      {step === 'wifi' && (
        <>
          <h1>{t('Connect to the internet')}</h1>
          <Wifi connected={() => setStep('choose')} />
          <div className="pills"><Pill plain onClick={() => setStep('choose')}>{t('Skip')}</Pill></div>
        </>
      )}
      {step === 'choose' && (
        <>
          <h1>{t('Try it, or install it?')}</h1>
          <p className="note">{t('Trying it runs from the USB stick, changes nothing on this computer, and forgets everything when you turn it off.')}</p>
          <div className="pills"><Pill first onClick={tryIt}>{t('Try it')}</Pill><Pill plain onClick={() => setStep('disk')}>{t('Install')}</Pill></div>
        </>
      )}
      {step === 'disk' && <Disks error={error} back={() => setStep('choose')} choose={(d) => { setDisk(d); setError(undefined); setStep('warning'); }} />}
      {step === 'warning' && disk && (
        <>
          <h1>{t('Everything on this disk will be erased')}</h1>
          <p className="note"><b>{disk.name}, {size(disk.size)}</b><br />{t('On it now: {0}', disk.contents || t('nothing'))}</p>
          <p className="note">{t('All files and systems on it, Windows too, are gone for good. The other disks are left alone.')}{onMove(disk) ? ` ${t('Afterwards it starts Noctorium TV OS on any PC you plug it into, and keeps your sign-ins and settings on it.')}` : ''}</p>
          <div className="pills"><Pill first onClick={() => setStep('disk')}>{t('Go back')}</Pill><Hold act={install}>{t('Hold OK for 3 seconds to erase it')}</Hold></div>
        </>
      )}
      {step === 'progress' && <Progress back={() => setStep('disk')} />}
    </main>
  );
}

function Disks({ error, choose, back }: { error?: string; choose: (disk: Disk) => void; back: () => void }) {
  const asked = useAsked<{ disks: Disk[] }>('/disks', 5000);
  return (
    <>
      <h1>{t('Where should it go?')}</h1>
      {(error ?? asked.error) && <p className="bad">{error ?? asked.error}</p>}
      <p className="note">{t('On a disk in this computer, or on another USB stick or SD card of 8 GB or more, which you can then carry to any PC. Plug it in and it shows here.')}</p>
      {asked.said && !asked.said.disks.length && <p className="note">{t('No disk found to install on. The USB stick itself is never offered.')}</p>}
      <div className="lines">
        {asked.said?.disks.map((d, i) => (
          <button type="button" key={d.path} className="line" data-first={i === 0 || undefined} onClick={() => choose(d)}>
            <b>{d.name}, {size(d.size)}{d.kind && <small>{kinds[d.kind]()}</small>}</b><span>{d.contents || t('Empty')}</span>
          </button>
        ))}
      </div>
      <div className="pills"><Pill plain onClick={back}>{t('Go back')}</Pill></div>
    </>
  );
}

function Progress({ back }: { back: () => void }) {
  const { said } = useAsked<Install>('/install', 1000);
  if (said?.state === 'done') {
    return (
      <>
        <h1>{t('Noctorium TV OS is installed')}</h1>
        <p className="note">{t('Take out the USB stick you started from, then restart. If the computer still starts its own system, choose the new disk in its start menu, often F12, F11 or Esc.')}</p>
        <div className="pills"><Pill first onClick={() => power('restart')}>{t('Restart')}</Pill></div>
      </>
    );
  }
  if (said?.state === 'failed') {
    return (
      <>
        <h1>{t('It could not be installed')}</h1>
        <p className="bad">{said.error}</p>
        <div className="pills"><Pill first onClick={back}>{t('Go back')}</Pill></div>
      </>
    );
  }
  return (
    <>
      <h1>{t('Installing…')}</h1>
      <p className="note">{t('Leave the USB stick in and the computer on.')}</p>
      <div className="progress"><i style={{ width: `${said?.percent ?? 0}%` }} /></div>
      <p className="quiet">{said?.percent ?? 0}%</p>
    </>
  );
}
