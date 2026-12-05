import { useEffect, useRef } from 'react';
import { usePart } from '../live';
import { sound } from '../sound';
import { useReach } from '../reach';
import { motes, type Mote } from '../base/customise';

/*
 * The moving background, and the moving now playing backdrops that share it: Base's motes drawn on a canvas about
 * thirty times a second, only while the tab is visible. With Animations off it is one still picture. The beat comes
 * from this tab's own sound, where it is the speaker; elsewhere the shapes move without it.
 */

const FRAME_MS = 33;

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export function drawMotes(context: CanvasRenderingContext2D, all: Mote[], width: number, height: number) {
  context.clearRect(0, 0, width, height);
  const side = Math.min(width, height);
  for (const m of all) {
    const x = m.x * width;
    const y = m.y * height;
    const r = m.radius * side;
    context.globalAlpha = m.alpha;
    if (m.kind === 'GLOW') {
      const g = context.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, m.colour);
      g.addColorStop(1, 'transparent');
      context.fillStyle = g;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (m.kind === 'DOT') {
      context.fillStyle = m.colour;
      context.beginPath();
      context.arc(x, y, Math.max(0.6, r), 0, Math.PI * 2);
      context.fill();
    } else {
      context.strokeStyle = m.colour;
      context.lineWidth = Math.max(1, r * 2);
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - m.length * side * 0.15, y + m.length * side);
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}

/** [motion] on a canvas filling its parent; [base] is the cover's colour where there is one. */
export function MotionCanvas({ motion, withBeat, base, className }: { motion: string; withBeat: boolean; base?: string; className?: string }) {
  const box = useRef<HTMLCanvasElement>(null);
  const settings = usePart('settings');
  const still = settings?.animations === false;
  // Drawn again in the new colours when the theme changes.
  const theme = settings?.colours?.accent;
  const local = useReach().where === 'here';
  const listen = withBeat && local && !still;
  useEffect(() => (listen ? sound.watch('LEVELS') : undefined), [listen]);
  useEffect(() => {
    const canvas = box.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || motion === 'NONE') return;
    const accent = css('--accent', '#8B5CF6');
    const colour = base ?? css('--card', '#1E1B4B');
    const peaks = [0, 0];
    const rms = [0, 0];
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const paint = (now: number) => {
      const width = (canvas.width = canvas.clientWidth * devicePixelRatio);
      const height = (canvas.height = canvas.clientHeight * devicePixelRatio);
      const beat = listen && sound.levels(peaks, rms) ? Math.min(1, Math.max(...rms) * 2) : 0;
      drawMotes(context, motes(motion, still ? 0 : now - start, 0, beat, accent, colour), width, height);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || now - last < FRAME_MS) return;
      last = now;
      paint(now);
    };
    if (still) paint(start);
    else frame = requestAnimationFrame(tick);
    const resize = () => still && paint(start);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); };
  }, [motion, base, still, listen, theme]);
  if (motion === 'NONE') return null;
  return <canvas ref={box} className={className ?? 'page-motion'} aria-hidden />;
}
