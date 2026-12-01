import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { usePart } from '../live';
import { cls } from '../util';
import { onAccent } from '../base/contrast';
import { stepped, studioColour, volumeColours, type VolumeLook } from '../base/more';

/*
 * The volume in each of its shapes and styles, as Base's VolumeLook has them: the same in the pop-out, beside the
 * speaker and in Settings' preview. Dragged, or moved by its own arrow keys, and read out as a slider is.
 */

/** The style's colours as custom properties, for more.css to draw with -- and, for a style of its own, everything inside in them. */
export function useVolumeStyle(look: VolumeLook): CSSProperties {
  const settings = usePart('settings');
  const page = settings?.colours ?? { panel: '#07050a', card: '#15101c', text: '#f8f4ff', subtext: '#cfc5da', accent: '#b47cff' };
  // The cover's colour is in the light of a theme that follows the artwork, and in the accent that does.
  const cover = settings?.accent === 'ARTWORK' ? page.accent : settings?.colours?.glow?.followsArtwork ? settings.colours.glow.colour : undefined;
  const c = volumeColours(look.style, page, page.accent, cover);
  const vars: Record<string, string> = { '--v-face': c.face, '--v-edge': c.edge, '--v-text': c.text, '--v-quiet': c.quiet, '--v-lit': c.lit, '--v-track': c.track };
  if (look.style !== 'THEME') Object.assign(vars, { '--text': c.text, '--subtext': c.quiet, '--accent': c.lit, '--on-accent': onAccent(c.lit), '--panel': c.face, '--card': c.track });
  return vars as CSSProperties;
}

const BARS = 10;
/** Where on its circle the dial begins and how far round it goes, in degrees, clockwise from the right. */
const DIAL_FROM = 135;
const DIAL_ROUND = 270;

const along = (at: number, length: number) => (length <= 0 ? 0 : Math.min(1, Math.max(0, at / length)));

/** Where on the dial a point is: its angle round the middle, the gap at the foot belonging to whichever end is nearer. */
export function turned(x: number, y: number, width: number, height: number): number {
  const angle = (Math.atan2(y - height / 2, x - width / 2) * 180) / Math.PI;
  const round = (((angle - DIAL_FROM) % 360) + 360) % 360;
  if (round <= DIAL_ROUND) return round / DIAL_ROUND;
  return round < DIAL_ROUND + (360 - DIAL_ROUND) / 2 ? 1 : 0;
}

const point = (degrees: number, radius: number) => {
  const turn = (degrees * Math.PI) / 180;
  return `${74 + Math.cos(turn) * radius} ${74 + Math.sin(turn) * radius}`;
};

function arc(share: number): string {
  const end = DIAL_FROM + DIAL_ROUND * Math.min(share, 0.9999);
  return `M${point(DIAL_FROM, 63)}A63 63 0 ${DIAL_ROUND * share > 180 ? 1 : 0} 1 ${point(end, 63)}`;
}

/** The volume as [look] says, from 0 to 1; [change] is told while it is dragged. [still], it is only a picture of one, inside a button. */
export function VolumeFace({ look, volume, muted, change, still }: { look: VolumeLook; volume: number; muted: boolean; change: (value: number) => void; still?: boolean }) {
  const dragged = useRef<number | null>(null);
  const level = muted ? 0 : Math.min(1, Math.max(0, volume));
  const figure = muted ? 'Muted' : `${Math.round(level * 100)}%`;
  const { shape } = look;
  const read = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (shape === 'VERTICAL') return 1 - along(y - 12, box.height - 24);
    if (shape === 'DIAL') return turned(x, y, box.width, box.height);
    const at = shape === 'CARD' ? along(x - 9, box.width - 18) : along(x, box.width);
    return shape === 'STEPS' ? Math.ceil(at * BARS) / BARS : at;
  };
  const tell = (value: number) => { dragged.current = value; change(Math.round(value * 100) / 100); };
  const slider = {
    role: 'slider', tabIndex: 0, 'aria-label': 'Volume', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(level * 100), 'aria-valuetext': figure,
    'aria-orientation': shape === 'VERTICAL' ? ('vertical' as const) : ('horizontal' as const),
    onKeyDown: (e: KeyboardEvent) => {
      const by = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!by) return;
      // The page's own arrow keys seek, and these are the volume's.
      e.preventDefault();
      e.stopPropagation();
      change(stepped(look, level, by));
    },
  };
  if (shape === 'NUMBER') {
    const Press = still ? 'span' : 'button';
    return (
      <div className={cls('vf vf-NUMBER', `vs-${look.style}`)}>
        <Press className="vf-press" data-keep aria-label="Quieter" aria-disabled={level <= 0} onClick={() => change(stepped(look, level, -1))}>−</Press>
        <span className={cls('vf-figure', muted && 'muted')} {...slider}>{figure}</span>
        <Press className="vf-press" data-keep aria-label="Louder" aria-disabled={level >= 1} onClick={() => change(stepped(look, level, 1))}>+</Press>
      </div>
    );
  }
  return (
    <div
      className={cls('vf', `vf-${shape}`, `vs-${look.style}`)}
      style={{ ['--at' as string]: level, ...(look.style === 'STUDIO' ? { ['--v-lit' as string]: studioColour(level) } : {}) }}
      {...slider}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        tell(read(e));
      }}
      onPointerMove={(e) => {
        if (dragged.current == null) return;
        const next = read(e);
        // Straight from one end of the dial to the other is a slip across the gap.
        if (shape === 'DIAL' && Math.abs(next - dragged.current) > 0.5) return;
        if (next !== dragged.current) tell(next);
      }}
      onPointerUp={() => { dragged.current = null; }}
      onPointerCancel={() => { dragged.current = null; }}
    >
      {shape === 'DIAL' ? (
        <>
          <svg viewBox="0 0 148 148" aria-hidden>
            <path className="track" d={arc(1)} />
            {level > 0 && <path className="lit" d={arc(level)} />}
            <circle className="knob" cx="74" cy="74" r="48" />
            <circle className="mark" r="3.5" cx={point(DIAL_FROM + DIAL_ROUND * level, 42).split(' ')[0]} cy={point(DIAL_FROM + DIAL_ROUND * level, 42).split(' ')[1]} />
          </svg>
          {look.percentage && <span className="vf-figure">{muted ? 'Muted' : Math.round(level * 100)}</span>}
        </>
      ) : shape === 'STEPS' ? (
        Array.from({ length: BARS }, (_, i) => (
          <i key={i} className={cls(i < Math.round(level * BARS) && 'on')}
            style={{ height: `${22 + (78 * (i + 1)) / BARS}%`, ...(look.style === 'STUDIO' ? { ['--v-lit' as string]: studioColour((i + 1) / BARS) } : {}) }} />
        ))
      ) : (
        <><i className="vf-track" /><i className="vf-lit" />{shape !== 'PILL' && <i className="vf-knob" />}</>
      )}
    </div>
  );
}
