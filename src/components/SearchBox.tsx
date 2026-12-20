import { useEffect, useRef, useState } from 'react';
import { Search as SearchIcon } from '../icons';
import { live, send, usePart } from '../live';
import { HOSTED } from '../mode';
import { findTikTok } from '../songFind';
import { go, useRoute } from '../router';
import { closeNowPlaying } from '../ui';
import { parse as parseBangs } from '../base/searchBangs';
import { providerName } from '../util';

const bangNames: Record<string, string> = {
  HYBRID: 'every service', YOUTUBE_MUSIC: providerName.YOUTUBE_MUSIC, YOUTUBE_VIDEO: 'YouTube videos', SOUNDCLOUD: providerName.SOUNDCLOUD,
  SPOTIFY: providerName.SPOTIFY, BANDCAMP: providerName.BANDCAMP, VK: providerName.VK, APPLE_MUSIC: providerName.APPLE_MUSIC,
  DEEZER: providerName.DEEZER, TIDAL: providerName.TIDAL,
};

/**
 * The box to search in: in the top bar, or on the Search page itself where the page is laid out as Noctorium's desktop
 * app is (settings.desktopApp), which has no top bar.
 */
export function SearchBox({ placeholder = 'Songs, artists, playlists — or paste a link', autoFocus = false }: { placeholder?: string; autoFocus?: boolean }) {
  const route = useRoute();
  const [text, setText] = useState(route.page === 'search' ? route.query.get('q') ?? '' : '');
  const timer = useRef<number>(0);
  const playLinks = !!usePart('settings')?.playLinksFromSearch;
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
    <form className="searchbox" onSubmit={(e) => { e.preventDefault(); submit(); }} role="search">
      <SearchIcon size={18} />
      <input value={text} onChange={(e) => typed(e.target.value)} placeholder={placeholder} aria-label="Search" autoFocus={autoFocus}
        title={HOSTED ? 'Start or end with !ytm, !ytv, !sc or !all to search one of them' : 'Start or end with !ytm, !sc, !sp, !bc, !vk or !all to search one service'} />
      {bang && <span className="bang-pill" title={`${bang.typed}: ${bangNames[bang.mode]} only`}>{bang.mode === 'HYBRID' ? 'All' : bangNames[bang.mode]}</span>}
    </form>
  );
}
