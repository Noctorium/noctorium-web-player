import { useEffect, useSyncExternalStore } from 'react';
import { youtube } from '../hosted/youtube';

/**
 * Where YouTube's player shows on a TV: over the cover's place on Now playing, and at the foot of the side's list on
 * every other page -- always in sight, and never under the 200 by 200 YouTube asks for. The player stays in one box for
 * its whole life, since an iframe that is moved starts again, so this only says where the box sits.
 */
export default function TvStage({ page }: { page: string }) {
  const active = useSyncExternalStore(youtube.subscribe, () => youtube.active);
  useEffect(() => {
    const stage = youtube.stage;
    if (!active) return;
    let was = '';
    const place = () => {
      const slot = document.querySelector('.yt-slot') ?? document.querySelector('.yt-corner');
      if (!slot) return;
      const r = slot.getBoundingClientRect();
      const now = `${r.left}px ${r.top}px ${r.width}px ${r.height}px`;
      if (now === was) return;
      was = now;
      Object.assign(stage.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      // The remote's focus must never go into YouTube's page, where the arrows would be lost.
      stage.querySelector('iframe')?.setAttribute('tabindex', '-1');
    };
    place();
    const timer = window.setInterval(place, 200);
    return () => window.clearInterval(timer);
  }, [active, page]);
  return null;
}
