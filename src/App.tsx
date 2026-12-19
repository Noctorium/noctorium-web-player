import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { FirstTimeSetup } from './components/FirstTimeSetup';
import { ArrowLeft, ArrowRight, BookmarkPlus, Disc3, Pin, Search as SearchIcon, Settings as SettingsIcon, X } from './icons';
import { live, send, useLive, usePart } from './live';
import { HOSTED } from './mode';
import { findTikTok } from './songFind';
import { go, useRoute } from './router';
import { cls, isLikedCollection } from './util';
import { Badge, Layers } from './components/Common';
import { setServiceBadgeStyle } from './components/Badge';
import { NoctoriumMark } from './components/Mark';
import { appIconSrc } from './base/looks';
import { MediaSession, MiniPlayer, PlayerBar } from './components/Player';
import { NowPlaying } from './components/NowPlaying';
import { skinOf, useSkin, WindowTitle } from './components/Skin';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Library, LocalPage, PlaylistPage } from './pages/Library';
import { DevicesPage, DownloadsPage, QueuePage } from './pages/Other';
import { SettingsPage } from './pages/Settings';
import { AccountPage, Avatar } from './pages/Account';
import { StatsPage } from './pages/Stats';
import { YearPage } from './pages/Year';
import { TogetherPage } from './pages/Together';
import { closeNowPlaying, MINI_TITLE_MARK, openNowPlaying, useUi } from './ui';
import { STANDARD_98, windows98Of, windows98Properties } from './windows98';
import { setIconSet } from './icons';
import { useLooks, useMore } from './looks';
import { restorePagePicture, usePagePicture } from './pagePicture';
import { parse as parseBangs } from './base/searchBangs';
import { accentIsWriting, onAccent } from './base/contrast';
import { glowImage } from './base/glow';
import { providerName } from './util';
import { applyLook, customise, motionNow, playSound, seasonColours, useCustomise } from './customise';
import { actionFor, keyName, sidebarOrder } from './base/customise';
import { MotionCanvas } from './components/Motion';

import { pages } from './sidebarPages';

/** The pages for the sidebar and the tab bar: Settings among them only while its button is not on the top bar. */
function usePages() {
  const home = (usePart('settings')?.settingsButton ?? 'home') === 'home';
  return home ? pages.filter(([id]) => id !== 'settings') : pages;
}

/** YouTube's player, which only the hosted player shows; left out of the other build. */
const YouTubeStage = HOSTED ? lazy(() => import('./hosted/Stage')) : null;

/**
 * The theme's colours on the page, so every Noctorium theme is this page's theme too -- and for the Windows themes
 * their skin, a class on the root that skins.css dresses the whole page from, with 98's drawn in the scheme of the
 * theme in force: its own grey, or Noctorium 98's night.
 *
 * And for the Glow themes their light: its colour as --glow, which styles.css eases from one song's to the next, and
 * its gradients as --glow-image, laid on the page under everything; drawn for the window's size, since a pool's
 * radius is a share of the window's longer side, and drawn again when the window changes size.
 */
function useTheme() {
  const settings = usePart('settings');
  const playback = usePart('playback');
  const custom = useCustomise();
  // A season's colours stand in for the theme's while seasons are on and one is current; the theme itself is left as it is.
  const season = settings && !skinOf(settings) ? seasonColours(custom) : undefined;
  useLayoutEffect(() => applyLook(custom), [custom]);
  useLayoutEffect(() => {
    const c = season ? { ...settings?.colours, ...season, onAccent: undefined, glow: undefined } : settings?.colours;
    if (!c || !settings) return;
    const root = document.documentElement;
    const skin = skinOf(settings);
    const scheme = skin === '98' ? windows98Of(settings) : undefined;
    for (const [name, value] of Object.entries(windows98Properties(scheme ?? STANDARD_98))) {
      if (scheme) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
    root.classList.toggle('w98-dark', !!scheme?.dark);
    root.style.setProperty('--bg', c.background);
    root.style.setProperty('--panel', c.panel);
    root.style.setProperty('--card', c.card);
    root.style.setProperty('--text', c.text);
    root.style.setProperty('--subtext', c.subtext);
    root.style.setProperty('--accent', c.accent);
    // Base's colour for writing on the accent, from Noctorium where it says so and worked out the same way where not.
    root.style.setProperty('--on-accent', c.onAccent ?? onAccent(c.accent));
    root.classList.toggle('accent-is-writing', accentIsWriting(c.accent, c.text, c.light));
    if (c.glow) root.style.setProperty('--glow', c.glow.colour);
    else root.style.removeProperty('--glow');
    root.classList.toggle('light', c.light);
    root.classList.toggle('no-motion', settings.animations === false);
    root.classList.toggle('skin-98', skin === '98');
    root.classList.toggle('skin-xp', skin === 'xp');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.panel);
  }, [settings?.colours, settings?.animations, settings?.theme, season]);
  const light = season ? undefined : settings?.colours?.glow;
  const shapes = light && JSON.stringify([light.strength, light.shapes]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('glow', !!light);
    if (!light) {
      root.style.removeProperty('--glow-image');
      return;
    }
    const draw = () => root.style.setProperty('--glow-image', glowImage(light, window.innerWidth, window.innerHeight));
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [shapes]);
  const { mini } = useUi();
  useEffect(() => {
    const t = playback?.track;
    document.title = (mini ? MINI_TITLE_MARK : '') + (t ? `${t.title} · ${t.artistLine} — Noctorium` : 'Noctorium');
  }, [playback?.track?.key, mini]);
  // The bar and the icons the listener chose: either Toolbar is a bar of another height, and the icons and the
  // services' badges are drawn from the set and the style in force everywhere at once.
  const looks = useLooks();
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('bar-toolbar', looks.playerBar === 'TOOLBAR' || looks.playerBar === 'TOOLBAR_2');
    document.documentElement.dataset.icons = looks.iconSet.toLowerCase();
    setIconSet(looks.iconSet);
    setServiceBadgeStyle(looks.serviceBadgeStyle);
  }, [looks.playerBar, looks.iconSet, looks.serviceBadgeStyle]);
  // Noctorium's own icon: the tab's, the skins' title bars' (through --noctorium-mark), and the window's when a shell
  // around this page (Electron, Tauri, GTK, WinUI) offers a way to change it.
  useLayoutEffect(() => {
    const src = appIconSrc(looks.appIconStyle);
    document.documentElement.style.setProperty('--noctorium-mark', `url('${src}')`);
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => { link.href = src; });
    (window as { noctoriumShell?: { setIcon?: (style: string) => void } }).noctoriumShell?.setIcon?.(looks.appIconStyle);
  }, [looks.appIconStyle]);
  const { buttonShape } = useMore();
  useLayoutEffect(() => { document.documentElement.dataset.buttons = buttonShape.toLowerCase(); }, [buttonShape]);
  // Whether this device is dark, for a theme that turns with it: told to whatever keeps the settings, now and as it changes.
  const turns = settings?.more?.dayAndNight.mode === 'SYSTEM';
  const connected = useLive((l) => l.connection) === 'open';
  useEffect(() => {
    if (!turns || !(connected || HOSTED)) return;
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const tell = () => { send('systemDark', { on: dark.matches }); };
    tell();
    dark.addEventListener('change', tell);
    return () => dark.removeEventListener('change', tell);
  }, [turns, connected]);
}

/** The services a bang can choose, by its mode, for the search box to say where a search is going. */
const bangNames: Record<string, string> = {
  HYBRID: 'every service', YOUTUBE_MUSIC: providerName.YOUTUBE_MUSIC, YOUTUBE_VIDEO: 'YouTube videos', SOUNDCLOUD: providerName.SOUNDCLOUD,
  SPOTIFY: providerName.SPOTIFY, BANDCAMP: providerName.BANDCAMP, VK: providerName.VK, APPLE_MUSIC: providerName.APPLE_MUSIC,
  DEEZER: providerName.DEEZER, TIDAL: providerName.TIDAL,
};

/** Space, the arrows and a few letters, wherever the page is, except while typing. */
function useKeys() {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      // A key being chosen in Settings > Keys is that page's.
      if (target.closest('input, textarea, select, [contenteditable], [data-key-capture]')) return;
      const playback = live.state.playback;
      // The listener's own keys where they set them (Settings > Keys), the usual ones otherwise.
      const seek = (by: number) => playback?.track && send('seek', { positionMs: Math.min(Math.max(0, playback.positionMs + by), playback.durationMs - 500) });
      switch (actionFor(customise().keys, keyName(e))) {
        case 'toggle': e.preventDefault(); send('toggle'); break;
        case 'forward': seek(5000); break;
        case 'back': seek(-5000); break;
        case 'forwardLong': seek(30000); break;
        case 'backLong': seek(-30000); break;
        case 'next': send('next'); break;
        case 'previous': send('previous'); break;
        case 'shuffle': send('shuffle'); break;
        case 'repeat': send('repeat'); break;
        case 'mute': send('mute'); break;
        case 'like': if (playback?.track) send('like', { track: playback.track }); break;
        case 'search': e.preventDefault(); document.querySelector<HTMLInputElement>('.searchbox input')?.focus(); break;
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
}

/**
 * The sidebar as Noctorium's desktop app has it, for the front-ends it opens (settings.desktopApp): the name beside
 * the mark, the pages, PLAYING (Now playing, Queue, Connect), the playlists pinned first and liked songs next, and
 * Settings at the foot -- so Electron, Tauri, GTK and WinUI look like the app they belong to.
 */
function DesktopSidebar() {
  const route = useRoute();
  const library = usePart('library');
  const ui = useUi();
  const nav = (id: string, label: string, Icon: ComponentType<{ size?: number }>, active: boolean, open: () => void) => (
    <button key={id} className={cls('nav-item', active && 'active')} title={label} onClick={open}>
      <Icon size={20} /> <span>{label}</span>
    </button>
  );
  const page = (id: string) => {
    const found = pages.find(([page]) => page === id);
    if (!found) return null;
    const [, label, Icon] = found;
    return nav(id, id === 'devices' ? 'Connect' : label, Icon, !ui.nowPlaying && route.page === id, () => { closeNowPlaying(); go(id === 'home' ? '/' : `/${id}`); });
  };
  const pinned = library?.pinned ?? [];
  const rank = (p: { key: string; provider: string; id: string; liked?: boolean }) => (pinned.includes(p.key) ? 0 : isLikedCollection(p) ? 1 : 2);
  const playlists = [...(library?.playlists ?? [])].sort((a, b) => rank(a) - rank(b));
  return (
    <aside className="sidebar desktop-sidebar">
      <div className="brand desktop-brand"><NoctoriumMark /> <span>Noctorium</span></div>
      {['home', 'search', 'library', 'downloads'].map(page)}
      <div className="sidebar-heading">Playing</div>
      {nav('now', 'Now playing', Disc3, ui.nowPlaying, () => openNowPlaying())}
      {['queue', 'devices', 'together'].map(page)}
      <div className="sidebar-heading">Playlists</div>
      <div className="sidebar-lists">
        {library?.local.map((p) => (
          <button key={p.id} className={cls('sidebar-list', route.page === 'local' && route.arg === p.id && 'active')}
            onClick={() => { closeNowPlaying(); go(`/local/${encodeURIComponent(p.id)}`); }}>
            {p.artworkUrl ? <img src={p.artworkUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="art" style={{ background: 'var(--card)' }} />}
            <span>{p.title}</span>
            {pinned.includes(p.id) && <Pin size={12} />}
          </button>
        ))}
        {playlists.map((p) => (
          <button key={p.key} className={cls('sidebar-list', route.page === 'playlist' && route.arg === p.key && 'active')}
            onClick={() => { closeNowPlaying(); send('openPlaylist', { key: p.key }); go(`/playlist/${encodeURIComponent(p.key)}`); }}>
            {p.artworkUrl ? <img src={p.artworkUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="art" style={{ background: 'var(--card)' }} />}
            <span>{p.title}</span>
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 4, alignItems: 'center' }}>{pinned.includes(p.key) && <Pin size={12} />}<Badge provider={p.provider} /></span>
          </button>
        ))}
      </div>
      {page('settings')}
    </aside>
  );
}

function Sidebar() {
  return usePart('settings')?.desktopApp ? <DesktopSidebar /> : <ClassicSidebar />;
}

function ClassicSidebar() {
  const route = useRoute();
  const library = usePart('library');
  const shown = usePages();
  const { sidebarOrder: order } = useCustomise();
  const ordered = sidebarOrder(shown.map(([id]) => id), order).map((id) => shown.find(([page]) => page === id)!);
  return (
    <aside className="sidebar">
      <div className="brand"><NoctoriumMark /> <span>NOCTORIUM</span></div>
      {ordered.map(([id, label, Icon]) => (
        <button key={id} className={cls('nav-item', route.page === id && 'active')} title={label} onClick={() => { closeNowPlaying(); go(id === 'home' ? '/' : `/${id}`); }}>
          <Icon size={20} /> <span>{label}</span>
        </button>
      ))}
      <div className="sidebar-heading">Playlists</div>
      <div className="sidebar-lists">
        {library?.playlists.map((p) => (
          <button key={p.key} className={cls('sidebar-list', route.page === 'playlist' && route.arg === p.key && 'active')}
            onClick={() => { closeNowPlaying(); send('openPlaylist', { key: p.key }); go(`/playlist/${encodeURIComponent(p.key)}`); }}>
            {p.artworkUrl ? <img src={p.artworkUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="art" style={{ background: 'var(--card)' }} />}
            <span>{p.title}</span>
            <span style={{ marginLeft: 'auto' }}><Badge provider={p.provider} /></span>
          </button>
        ))}
        {library?.local.map((p) => (
          <button key={p.id} className={cls('sidebar-list', route.page === 'local' && route.arg === p.id && 'active')}
            onClick={() => { closeNowPlaying(); go(`/local/${encodeURIComponent(p.id)}`); }}>
            <span className="art" style={{ background: 'var(--card)' }} />
            <span>{p.title}</span>
          </button>
        ))}
      </div>
      {HOSTED && (
        <a className="sidebar-get" href="https://noctorium.xyz" target="_blank" rel="noreferrer">
          <strong>Noctorium for your computer and phone</strong>
          <span>With your own YouTube Music and SoundCloud accounts.</span>
        </a>
      )}
    </aside>
  );
}

function TopBar() {
  const route = useRoute();
  const connection = useLive((l) => l.connection);
  const [text, setText] = useState(route.page === 'search' ? route.query.get('q') ?? '' : '');
  const timer = useRef<number>(0);
  const settings = usePart('settings');
  const playLinks = !!settings?.playLinksFromSearch;
  useEffect(() => { if (route.page === 'search') setText(route.query.get('q') ?? ''); }, [route]);

  function typed(value: string) {
    // A music link pasted in plays at once when Settings says so: no Enter, no Link page.
    const pasted = value.trim();
    // A TikTok link opens its card on the Search page, pasted or typed.
    if (findTikTok(pasted)) { setText(value); go(`/search?q=${encodeURIComponent(pasted)}`, route.page === 'search'); return; }
    if (playLinks && pasted.length - text.trim().length >= 8 && /^https?:\/\//.test(pasted)) {
      setText(value);
      send('openLink', { text: pasted }).then((e) => !e && live.notice('Opening the link…'));
      return;
    }
    setText(value);
    window.clearTimeout(timer.current);
    // Search as it is typed, a moment after the typing stops, and replace rather than stack the history.
    timer.current = window.setTimeout(() => {
      const q = value.trim();
      if (/^https?:\/\//.test(q)) return;
      if (q) go(`/search?q=${encodeURIComponent(q)}`, route.page === 'search');
    }, 350);
  }

  function submit() {
    const q = text.trim();
    if (!q) return;
    if (findTikTok(q)) { closeNowPlaying(); go(`/search?q=${encodeURIComponent(q)}`); return; }
    if (/^https?:\/\//.test(q) || /^(music\.youtube\.com|soundcloud\.com|youtu\.be)/.test(q) || (!HOSTED && /^[\w-]+\.bandcamp\.com\//.test(q))) {
      send('openLink', { text: q }).then((e) => !e && live.notice('Opening the link…'));
      return;
    }
    closeNowPlaying();
    go(`/search?q=${encodeURIComponent(q)}`);
  }

  // A bang at either end of what is typed sends the search to one service; the box says which, as it is typed.
  const bang = parseBangs(text).bang;
  return (
    <header className="topbar">
      <button className="round-button" aria-label="Back" onClick={() => history.back()}><ArrowLeft size={20} /></button>
      <button className="round-button" aria-label="Forward" onClick={() => history.forward()}><ArrowRight size={20} /></button>
      <form className="searchbox" onSubmit={(e) => { e.preventDefault(); submit(); }} role="search">
        <SearchIcon size={18} />
        <input value={text} onChange={(e) => typed(e.target.value)} placeholder="Songs, artists, playlists — or paste a link" aria-label="Search"
          title={HOSTED ? 'Start or end with !ytm, !ytv, !sc or !all to search one of them' : 'Start or end with !ytm, !sc, !sp, !bc, !vk or !all to search one service'} />
        {bang && <span className="bang-pill" title={`${bang.typed}: ${bangNames[bang.mode]} only`}>{bang.mode === 'HYBRID' ? 'All' : bangNames[bang.mode]}</span>}
      </form>
      {!HOSTED && (
        <span className="connection">
          <span className={cls('dot', connection !== 'open' && 'off')} />
          <span>{connection === 'open' ? 'Connected' : connection === 'connecting' ? 'Connecting…' : 'Reconnecting…'}</span>
        </span>
      )}
      <span className="top-you">
        {(settings?.settingsButton ?? 'home') === 'home' && (
          <button className={cls('round-button', route.page === 'settings' && 'on')} aria-label="Settings" onClick={() => { closeNowPlaying(); go('/settings'); }}><SettingsIcon size={20} /></button>
        )}
        <YouMenu />
      </span>
    </header>
  );
}

/**
 * The link pasted last, while it is a public Spotify playlist the library does not follow yet -- opened from its
 * public page, with nobody signed in. Keep in library follows it, as Settings' public playlists are followed: in the
 * library from then on, read afresh from its page with it. Put away for that link with the cross.
 */
function KeepLink() {
  const link = usePart('link');
  const adding = usePart('settings')?.spotify?.addingPublicPlaylist ?? false;
  const [putAway, setPutAway] = useState<string>();
  if (!link?.canKeepInLibrary || link.status !== 'done' || !link.url || putAway === link.url) return null;
  const url = link.url;
  return (
    <div className="keep-link" role="status">
      <div className="keep-text">
        <strong>A public Spotify playlist, opened from its link</strong>
        {link.message && <small>{link.message}</small>}
      </div>
      <button className="button small primary" disabled={adding} onClick={() => send('spotifyPublicAdd', { link: url })}>
        {adding ? <><span className="spinner small" aria-hidden /> Reading its page…</> : <><BookmarkPlus size={14} /> Keep in library</>}
      </button>
      <button className="round-button" aria-label="Put this away" onClick={() => setPutAway(url)}><X size={16} /></button>
    </div>
  );
}

function TabBar() {
  const route = useRoute();
  const { nowPlaying } = useUi();
  return (
    <nav className="tabbar">
      {usePages().filter(([id]) => ['home', 'search', 'library', 'queue', 'settings'].includes(id)).map(([id, label, Icon]) => (
        <button key={id} className={cls(route.page === id && !nowPlaying && 'active')} onClick={() => { closeNowPlaying(); go(id === 'home' ? '/' : `/${id}`); }}>
          <Icon size={21} /> {label}
        </button>
      ))}
    </nav>
  );
}

function Notices() {
  const notices = useLive((l) => l.notices);
  return (
    <div className="notices" aria-live="polite">
      {notices.map((n) => <div key={n.id} className={cls('notice', n.tone)}>{n.text}</div>)}
    </div>
  );
}

function Page() {
  const route = useRoute();
  switch (route.page) {
    case 'search': return <Search />;
    case 'library': return <Library />;
    case 'playlist': return <PlaylistPage />;
    case 'local': return <LocalPage />;
    case 'queue': return <QueuePage />;
    case 'downloads': return HOSTED ? <Home /> : <DownloadsPage />;
    case 'devices': return HOSTED ? <Home /> : <DevicesPage />;
    case 'settings': return <SettingsPage />;
    case 'account': return <AccountPage />;
    case 'stats': return <StatsPage />;
    case 'year': return <YearPage />;
    case 'together': return <TogetherPage />;
    case 'now-playing': openNowPlaying(); return <Home />;
    default: return <Home />;
  }
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="gate">
      <div>
        <NoctoriumMark />
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </div>
  );
}

/** The listener's own picture, behind everything the page draws, with the page's colour over it. */
function PagePicture() {
  const picture = usePagePicture();
  useEffect(() => { void restorePagePicture(); }, []);
  useLayoutEffect(() => { document.documentElement.classList.toggle('pictured', !!picture); }, [!!picture]);
  if (!picture) return null;
  return (
    <div className="page-picture" aria-hidden style={{ ['--dim' as string]: `${picture.dim}%` }}>
      <img src={picture.url} alt="" style={{ filter: picture.blur ? `blur(${picture.blur}px)` : undefined, inset: -picture.blur * 2, width: `calc(100% + ${picture.blur * 4}px)`, height: `calc(100% + ${picture.blur * 4}px)` }} />
    </div>
  );
}

export function App() {
  useTheme();
  useKeys();
  const connection = useLive((l) => l.connection);
  const hasState = useLive((l) => !!l.state.settings);
  const setupDone = useLive((l) => l.state.settings?.setupDone);
  const { nowPlaying, mini } = useUi();
  const route = useRoute();
  const skin = useSkin();
  const custom = useCustomise();
  useButtonSounds();

  if (connection === 'unauthorised') {
    return (
      <Gate title="This needs the link with the key">
        Open the address <code>noctorium web</code> printed — it ends in <code>?key=…</code> — or scan the code it showed with your phone.
        Anyone on the network can reach this page; only someone with the key can use it.
      </Gate>
    );
  }
  if (!hasState) return <Gate title="Noctorium">{connection === 'closed' ? 'Noctorium is not answering. Is noctorium web still running?' : 'Connecting…'}</Gate>;
  // A first start: the setup, in place of the page, until it is finished or skipped.
  if (setupDone === false) return <FirstTimeSetup />;
  if (mini) return <><MiniPlayer /><MediaSession /></>;

  return (
    <div className="app">
      <PagePicture />
      {!skin && <MotionCanvas motion={motionNow(custom)} withBeat={custom.motionWithBeat} />}
      {skin && <WindowTitle />}
      <Sidebar />
      <main className="main">
        <TopBar />
        {!HOSTED && <KeepLink />}
        <div className="content" key={route.page + (route.arg ?? '')}><Page /></div>
      </main>
      {nowPlaying && <NowPlaying />}
      <PlayerBar />
      <TabBar />
      <Notices />
      <Layers />
      <MediaSession />
      {YouTubeStage && <Suspense fallback={null}><YouTubeStage /></Suspense>}
    </div>
  );
}

/**
 * A sound for a choice or a switch, and one as the page opens, with the pack chosen in Settings: one listener for the
 * whole page, so every chip, card, sidebar page and switch sounds alike. A like and a song queued sound from send().
 */
function useButtonSounds() {
  useEffect(() => {
    if (customise().sounds.startup) playSound('STARTUP');
    const click = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[role=switch]')) playSound('TOGGLE');
      else if (target.closest('.chip, .choice-card, .nav-item, .tabbar button, .setting-tabs button')) playSound('CLICK');
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
}

/** The picture at the top, and what it opens: the account, or its Stats, as in the apps. */
function YouMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const shut = () => setOpen(false);
    window.addEventListener('click', shut);
    return () => window.removeEventListener('click', shut);
  }, [open]);
  const to = (path: string) => { setOpen(false); closeNowPlaying(); go(path); };
  return (
    <span className="you-menu">
      <button className="avatar-button" aria-label="Your account" aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}><Avatar size={32} /></button>
      {open && (
        <div className="you-menu-list" role="menu">
          <button role="menuitem" onClick={() => to('/account')}>Account</button>
          <button role="menuitem" onClick={() => to('/stats')}>Stats</button>
        </div>
      )}
    </span>
  );
}
