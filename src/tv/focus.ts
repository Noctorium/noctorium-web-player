/*
 * Moving round the TV page with a remote: the arrows move the browser's own focus between the buttons on screen, so
 * OK is a button's own press, and a mouse or a screen reader finds the same buttons.
 */

export type Way = 'left' | 'right' | 'up' | 'down';
export interface Box { left: number; top: number; right: number; bottom: number }

/**
 * Which of [boxes] an arrow goes to from [from], or -1 for none that way: the nearest, where being out of line counts
 * for more than being far, so Down from a card goes to the card under it and not to one a little nearer to the side.
 */
export function nextBox(from: Box, boxes: Box[], way: Way): number {
  let best = -1;
  let least = Infinity;
  const across = way === 'left' || way === 'right';
  boxes.forEach((to, i) => {
    const ahead = way === 'left' ? from.left - to.right : way === 'right' ? to.left - from.right
      : way === 'up' ? from.top - to.bottom : to.top - from.bottom;
    // A focused button is drawn a little larger, so neighbours may overlap by a few pixels.
    if (ahead < -12) return;
    const [a1, a2, b1, b2] = across ? [from.top, from.bottom, to.top, to.bottom] : [from.left, from.right, to.left, to.right];
    const apart = Math.max(0, b1 - a2, a1 - b2);
    // Sideways, only what is level: Right at the end of a line does not jump to another one.
    if (across && apart > 0) return;
    const middles = Math.abs((a1 + a2) / 2 - (b1 + b2) / 2);
    const cost = Math.max(0, ahead) + apart * 4 + Math.min(middles, 400) / 10;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

const buttons = (within: ParentNode | null): HTMLElement[] =>
  within ? Array.from(within.querySelectorAll('button')).filter((b) => b.offsetWidth > 0 && !b.disabled) : [];

export function focusOn(el: HTMLElement | null | undefined) {
  if (!el || el === document.activeElement) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: el.closest('.side') ? 'nearest' : 'center', inline: 'center', behavior: 'smooth' });
}

/** Where the remote is: a menu over the page, while there is one, or the page. */
const area = () => document.querySelector('.menu') ?? document.querySelector('.page');

/** The button a page starts on: the one it marks, or its first; the list at the side while it has none. */
export function focusFirst() {
  const page = area();
  focusOn(page?.querySelector<HTMLElement>('button[data-first]:not(:disabled)') ?? buttons(page)[0]
    ?? document.querySelector<HTMLElement>('.side .on') ?? buttons(document)[0]);
}

/** The arrow's move: Up and Down stay in the side's list or on the page, and Left and Right go between the two. */
export function moveFocus(way: Way) {
  const now = document.activeElement as HTMLElement | null;
  if (!now || now.tagName !== 'BUTTON') return focusFirst();
  const side = now.closest('.side');
  if ((side && way === 'right') || (!now.closest('.menu') && document.querySelector('.menu'))) return focusFirst();
  const across = way === 'left' || way === 'right';
  const among = buttons((across && now.closest('.row')) || side || area());
  const to = among[nextBox(now.getBoundingClientRect(), among.map((b) => b.getBoundingClientRect()), way)];
  if (to && to !== now) focusOn(to);
  else if (way === 'left' && !side && !now.closest('.menu')) focusOn(document.querySelector<HTMLElement>('.side .on'));
}
