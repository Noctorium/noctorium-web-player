import { useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Heart, Star, ThumbsUp } from '../icons';
import { live, send, usePart } from '../live';
import { cls } from '../util';
import { HOSTED } from '../mode';
import { useMore } from '../looks';
import { Switch } from '../components/Common';
import { VolumeFace, useVolumeStyle } from '../components/VolumeFace';
import { Block, Cards, Chips, Row } from './Settings';
import {
  BUTTON_SHAPES, CODE_PREFIX, LIKE_ICONS, LYRICS_FONTS, LYRICS_HIGHLIGHTS, LYRICS_SIZES, LYRICS_SPACINGS, THEME_MODES, THEME_PARTS, VOLUME_OPENS,
  VOLUME_SHAPES, VOLUME_STEPS, VOLUME_STYLES, hardToRead, inOrder, isLight, readThemeCode, type DayAndNight, type LyricsLook, type VolumeLook,
} from '../base/more';
import { LEAST_DIM, MOST_BLUR, MOST_DIM, drawPagePicture, forgetPagePicture, setPagePicture, usePagePicture } from '../pagePicture';
import type { Choice } from '../base/looks';

/*
 * Settings' blocks for what came with 0.50: the volume pop-out, whole looks, day and night, the listener's own themes
 * and picture, the buttons and the lyrics. Each is a part of the settings sent back whole with one thing changed.
 */

const pairs = (choices: Choice[]): [string, string][] => choices.map((c) => [c.name, c.title]);

// ------------------------------------------------------------------ the volume

export function VolumeSettings() {
  const { volume: look } = useMore();
  const set = (change: Partial<VolumeLook>) => send('volumeLook', { look: { ...look, ...change } });
  const [level, setLevel] = useState(0.6);
  const style = useVolumeStyle(look);
  const sample = (c: Partial<VolumeLook>) => <VolumeSample look={{ ...look, ...c }} />;
  return (
    <>
      <Block setting="volume-shape" title="Volume pop-out">
        <div className={cls('volume-preview', `vbox-${look.style}`)} style={style}>
          <VolumeFace look={look} volume={level} muted={false} change={setLevel} />
        </div>
        <Cards choices={VOLUME_SHAPES} chosen={look.shape} choose={(shape) => set({ shape })} extra={(c) => sample({ shape: c.name })} />
      </Block>
      <Block setting="volume-style" title="Pop-out theme">
        <Cards choices={VOLUME_STYLES} chosen={look.style} choose={(name) => set({ style: name })} extra={(c) => sample({ style: c.name })} />
      </Block>
      <Row setting="volume-opens" title="How the volume opens" wide detail={VOLUME_OPENS.find((o) => o.name === look.opens)?.description}>
        <Chips choices={pairs(VOLUME_OPENS)} chosen={look.opens} choose={(opens) => set({ opens })} />
      </Row>
      <Row setting="volume-inside" title="What is in the pop-out" wide detail="Mute and the boost are always there while they are on.">
        <div className="chips flush">
          {([['percentage', 'Percentage'], ['mute', 'Mute'], ['boost', 'Boost'], ...(HOSTED ? [] : [['speed', 'Speed']]), ['quickLevels', '25, 50, 75, 100%']] as [keyof VolumeLook, string][]).map(([part, label]) => (
            <button key={part} className={cls('chip', !!look[part] && 'on')} aria-pressed={!!look[part]} onClick={() => set({ [part]: !look[part] })}>{label}</button>
          ))}
        </div>
      </Row>
      <Row setting="volume-scroll" title="Scroll over the speaker" detail="The mouse wheel over the speaker turns it up and down.">
        <Switch on={look.scroll} change={(scroll) => set({ scroll })} label="Scroll over the speaker" />
      </Row>
      <Row setting="volume-step" title="One notch moves it" detail="With the wheel over the speaker, or an arrow key on the volume.">
        <Chips choices={VOLUME_STEPS.map((s) => [String(s), `${s}%`])} chosen={String(look.step)} choose={(step) => set({ step: Number(step) })} />
      </Row>
    </>
  );
}

/** A shape in a style, to look at rather than to turn. */
function VolumeSample({ look }: { look: VolumeLook }) {
  const style = useVolumeStyle(look);
  return <span className={cls('volume-sample', `vbox-${look.style}`)} style={style} aria-hidden inert><VolumeFace still look={look} volume={0.6} muted={false} change={() => undefined} /></span>;
}

// ------------------------------------------------------------------ whole looks

export function LookSettings() {
  const { looks, canUndoLook } = useMore();
  const [name, setName] = useState('');
  const file = useRef<HTMLInputElement>(null);
  return (
    <Block setting="looks" title="Looks">
      <div className="look-cards">
        {looks.map((l) => (
          <div key={`${l.own}${l.name}`} className="look-card" style={l.background ? { background: l.background, color: l.text } : undefined}>
            <button className="wear" onClick={() => send('lookUse', { name: l.name, own: l.own })}>
              {l.accent && <i style={{ background: l.accent }} />}<strong>{l.name}</strong>
            </button>
            {l.own && (
              <span>
                <button onClick={() => l.file && saveText(`${l.name}.noctorium-look.json`, l.file)}>Export</button>
                <button onClick={() => send('lookForget', { name: l.name })}>Forget</button>
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="setting-note">The theme, seek bar, volume, lyrics, icons and the rest together. Nothing about who is listening is in one.</p>
      <div className="inline-form">
        {canUndoLook && <button className="button small" onClick={() => send('lookUndo')}>Undo the last look</button>}
        <input className="field" value={name} maxLength={24} placeholder="Keep how it looks now as…" aria-label="A name for this look" onChange={(e) => setName(e.target.value)} />
        <button className="button small" disabled={!name.trim()} onClick={() => { send('lookKeep', { name }); setName(''); }}>Keep</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          // A look is a few hundred letters; anything the size of a picture is something else.
          if (chosen && chosen.size > 64 * 1024) live.notice('That file is not a Noctorium look', 'bad');
          else chosen?.text().then((text) => send('lookFile', { text }));
        }} />
        <button className="button small" onClick={() => file.current?.click()}>Import…</button>
      </div>
    </Block>
  );
}

function saveText(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name.replace(/[\\/:*?"<>|]/g, '');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

// ------------------------------------------------------------------ day and night, own themes, the picture

const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const minuteOf = (text: string) => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };

export function DayAndNightSettings() {
  const settings = usePart('settings');
  const { dayAndNight: d } = useMore();
  const set = (change: Partial<DayAndNight>) => send('dayAndNight', { look: { ...d, ...change } });
  const theme = (part: 'day' | 'night', label: string) => (
    <label>{label}
      <select className="field" value={d[part]} onChange={(e) => set({ [part]: e.target.value })}>
        {settings?.themes.map((t) => <option key={t.name} value={t.name}>{t.title}</option>)}
        {!settings?.themes.some((t) => t.name === d[part]) && <option value={d[part]}>Custom</option>}
      </select>
    </label>
  );
  const time = (part: 'dayStarts' | 'nightStarts', label: string) => (
    <label>{label}<input className="field" type="time" value={clock(d[part])} onChange={(e) => { if (e.target.value) set({ [part]: minuteOf(e.target.value) }); }} /></label>
  );
  return (
    <Row setting="day-and-night" title="Day and night" wide detail={THEME_MODES.find((m) => m.name === d.mode)?.description}>
      <Chips choices={pairs(THEME_MODES)} chosen={d.mode} choose={(mode) => set({ mode })} />
      {d.mode !== 'ONE' && <div className="day-and-night">{theme('day', 'By day')}{theme('night', 'By night')}</div>}
      {d.mode === 'CLOCK' && <div className="day-and-night">{time('dayStarts', 'Day starts')}{time('nightStarts', 'Night starts')}</div>}
    </Row>
  );
}

export function OwnThemes() {
  const colours = usePart('settings')?.colours;
  const { savedThemes } = useMore();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const read = readThemeCode(code);
  if (!colours) return null;
  const now = Object.fromEntries(THEME_PARTS.map(([part]) => [part, colours[part].toLowerCase()])) as Record<(typeof THEME_PARTS)[number][0], string>;
  const hard = hardToRead({ ...now, light: isLight(now.background) });
  const copy = (text: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => live.notice('The code is on the clipboard', 'good'), () => setCode(text));
    // A page served over the house's network may have no clipboard: the code is put in the field, to copy from there.
    else { setCode(text); live.notice('Copy the code from the field below'); }
  };
  return (
    <Block setting="own-themes" title="Your themes">
      <div className="theme-colours">
        {THEME_PARTS.map(([part, label]) => (
          <label key={part}>
            <input type="color" value={now[part]} onChange={(e) => send('customTheme', { ...now, [part]: e.target.value })} />{label}
          </label>
        ))}
      </div>
      <p className="setting-note">{hard.length ? hard.join(' ') : 'Changing a colour starts a theme of your own from the one in use.'}</p>
      {savedThemes.length > 0 && (
        <div className="look-cards">
          {savedThemes.map((t) => (
            <div key={t.name} className="look-card" style={{ background: t.background, color: t.text }}>
              <button className="wear" onClick={() => send('themeUse', { name: t.name })}><i style={{ background: t.accent }} /><strong>{t.name}</strong></button>
              <span><button onClick={() => copy(t.code)}>Copy code</button><button onClick={() => send('themeForget', { name: t.name })}>Forget</button></span>
            </div>
          ))}
        </div>
      )}
      <div className="inline-form">
        <input className="field" value={name} maxLength={24} placeholder="Keep the theme in use as…" aria-label="A name for this theme" onChange={(e) => setName(e.target.value)} />
        <button className="button small" disabled={!name.trim()} onClick={() => { send('themeKeep', { name }); setName(''); }}>Keep</button>
      </div>
      <div className="inline-form">
        <input className="field" value={code} placeholder={`Paste a theme code, ${CODE_PREFIX}…`} aria-label="A theme code" onChange={(e) => setCode(e.target.value)} />
        {read && <span className="code-preview" style={{ background: read.colours.background, color: read.colours.text }}><i style={{ background: read.colours.accent }} />{read.name}</span>}
        <button className="button small" disabled={!read} onClick={() => send('themeCode', { code }).then((e) => !e && setCode(''))}>Use it</button>
      </div>
      {code.trim() && !read && <p className="setting-note bad">That is not a whole theme code. One starts with {CODE_PREFIX}</p>}
      {read && hardToRead(read.colours).map((line) => <p key={line} className="setting-note bad">{line}</p>)}
    </Block>
  );
}

export function PagePictureSettings() {
  const picture = usePagePicture();
  const file = useRef<HTMLInputElement>(null);
  const choose = async (chosen?: File) => {
    if (chosen && !(await setPagePicture(chosen))) live.notice('That is not a picture this browser can read', 'bad');
  };
  const slider = (part: 'blur' | 'dim', label: string, least: number, most: number) => picture && (
    <label>{label}
      <input className="bar" type="range" min={least} max={most} value={picture[part]} aria-label={label}
        style={{ ['--fill' as string]: `${((picture[part] - least) / (most - least)) * 100}%` }} onChange={(e) => drawPagePicture({ [part]: Number(e.target.value) })} />
    </label>
  );
  return (
    <Row setting="page-picture" title="Page picture" wide detail="Your own picture behind the pages. It is kept in this browser and sent nowhere.">
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      <button className="button small" onClick={() => file.current?.click()}>{picture ? 'Choose another…' : 'Choose a picture…'}</button>
      {picture && <button className="button small danger" onClick={forgetPagePicture}>Remove</button>}
      {picture && <div className="picture-sliders">{slider('blur', 'Blur', 0, MOST_BLUR)}{slider('dim', 'Darkness', LEAST_DIM, MOST_DIM)}</div>}
    </Row>
  );
}

// ------------------------------------------------------------------ the buttons

const likeIcons = { HEART: Heart, STAR: Star, THUMB: ThumbsUp } as const;

/** The tools of the Centred bar, which can be put in the listener's own order. */
export const ORDERED: [string, string][] = [['SLEEP_TIMER', 'Sleep timer'], ['LYRICS', 'Lyrics'], ['QUEUE', 'Queue'], ['DEVICES', 'Where it plays']];

export function ButtonSettings() {
  const { likeIcon, buttonShape, buttonOrder } = useMore();
  const shown = inOrder(HOSTED ? ORDERED.filter(([id]) => id !== 'DEVICES') : ORDERED, ([id]) => id, buttonOrder);
  const move = (id: string, by: number) => send('buttonMove', { name: id, by, shown: shown.map(([other]) => other).join(',') });
  return (
    <>
      <Row setting="like-icon" title="Like icon" detail="What likes a song.">
        <div className="chips flush">
          {LIKE_ICONS.map((c) => {
            const Icon = likeIcons[c.name as keyof typeof likeIcons];
            return <button key={c.name} className={cls('chip', likeIcon === c.name && 'on')} onClick={() => send('likeIcon', { name: c.name })}><Icon size={15} fill="currentColor" /> {c.title}</button>;
          })}
        </div>
      </Row>
      <Row setting="button-shape" title="Button shape" wide detail={BUTTON_SHAPES.find((s) => s.name === buttonShape)?.description}>
        <Chips choices={pairs(BUTTON_SHAPES)} chosen={buttonShape} choose={(name) => send('buttonShape', { name })} />
      </Row>
      <Row setting="button-order" title="Button order" wide detail="The tools at the right of the Centred bar, in the order you want them.">
        <div className="columns-editor">
          {shown.map(([id, label], i) => (
            <div key={id} className="column">
              <span>{label}</span>
              <button className="round-button" aria-label={`Move ${label} earlier`} disabled={i === 0} onClick={() => move(id, -1)}><ArrowLeft size={15} style={{ transform: 'rotate(90deg)' }} /></button>
              <button className="round-button" aria-label={`Move ${label} later`} disabled={i === shown.length - 1} onClick={() => move(id, 1)}><ArrowRight size={15} style={{ transform: 'rotate(90deg)' }} /></button>
            </div>
          ))}
        </div>
        {buttonOrder.length > 0 && <button className="button small" onClick={() => send('buttonsReset')}>As they were</button>}
      </Row>
    </>
  );
}

// ------------------------------------------------------------------ the lyrics

export function LyricsSettings() {
  const { lyrics: look } = useMore();
  const set = (change: Partial<LyricsLook>) => send('lyricsLook', { look: { ...look, ...change } });
  return (
    <>
      <Row setting="lyrics-font" title="Lyrics typeface"><Chips choices={pairs(LYRICS_FONTS)} chosen={look.font ?? ''} choose={(font) => set({ font: font || undefined })} /></Row>
      <Row setting="lyrics-size" title="Lyrics size"><Chips choices={pairs(LYRICS_SIZES)} chosen={look.size} choose={(size) => set({ size })} /></Row>
      <Row setting="lyrics-spacing" title="Line spacing"><Chips choices={pairs(LYRICS_SPACINGS)} chosen={look.spacing} choose={(spacing) => set({ spacing })} /></Row>
      <Row setting="lyrics-highlight" title="The line being sung" wide detail={LYRICS_HIGHLIGHTS.find((h) => h.name === look.highlight)?.description}>
        <Chips choices={pairs(LYRICS_HIGHLIGHTS)} chosen={look.highlight} choose={(highlight) => set({ highlight })} />
      </Row>
      <Row setting="lyrics-glow" title="Lyrics light" detail="A soft light round the line being sung.">
        <Switch on={look.glow} change={(glow) => set({ glow })} label="Lyrics light" />
      </Row>
    </>
  );
}

/** How the lyrics are set, as custom properties and classes for more.css. */
export function lyricsStyle(look: LyricsLook): { className: string; style: CSSProperties } {
  const size = { SMALL: 0.85, LARGE: 1.2, HUGE: 1.45 }[look.size] ?? 1;
  const gap = { TIGHT: 0.82, WIDE: 1.35 }[look.spacing] ?? 1;
  const font = look.font === 'SERIF' ? 'Georgia, "Times New Roman", serif' : look.font === 'MONO' ? 'ui-monospace, "Cascadia Mono", Consolas, monospace' : undefined;
  return {
    className: cls(`lh-${look.highlight}`, look.glow && 'lyrics-glow', look.alignment === 'CENTRE' && 'lyrics-centre', !look.dimOtherLines && 'lyrics-undimmed'),
    style: { ['--lyrics-size' as string]: size, ['--lyrics-gap' as string]: gap, fontFamily: font },
  };
}
