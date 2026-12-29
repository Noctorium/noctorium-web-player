import type { Way } from './focus';

export type Act = 'ok' | 'back' | 'toggle' | 'play' | 'pause' | 'stop' | 'next' | 'previous' | 'forward' | 'rewind' | 'louder' | 'quieter' | 'mute' | 'menu';
export type Press = { move: Way; act?: undefined } | { act: Act; move?: undefined };

/** By key code: the ones every keyboard has, Samsung's (10009 and the 10000s, 400s) and LG's Back (461). */
const codes: Record<number, Press> = {
  37: { move: 'left' }, 38: { move: 'up' }, 39: { move: 'right' }, 40: { move: 'down' },
  13: { act: 'ok' }, 27: { act: 'back' }, 461: { act: 'back' }, 10009: { act: 'back' },
  179: { act: 'toggle' }, 10252: { act: 'toggle' }, 415: { act: 'play' }, 19: { act: 'pause' }, 413: { act: 'stop' }, 178: { act: 'stop' },
  176: { act: 'next' }, 10233: { act: 'next' }, 177: { act: 'previous' }, 10232: { act: 'previous' },
  417: { act: 'forward' }, 412: { act: 'rewind' }, 175: { act: 'louder' }, 174: { act: 'quieter' }, 173: { act: 'mute' },
  93: { act: 'menu' }, 457: { act: 'menu' }, 10135: { act: 'menu' },
};

/** By name, for remotes whose keys come with no code of their own. */
const names: Record<string, Press> = {
  ArrowLeft: { move: 'left' }, ArrowUp: { move: 'up' }, ArrowRight: { move: 'right' }, ArrowDown: { move: 'down' },
  Enter: { act: 'ok' }, Select: { act: 'ok' }, Escape: { act: 'back' }, GoBack: { act: 'back' }, BrowserBack: { act: 'back' }, XF86Back: { act: 'back' },
  MediaPlayPause: { act: 'toggle' }, MediaPlay: { act: 'play' }, MediaPause: { act: 'pause' }, MediaStop: { act: 'stop' },
  MediaTrackNext: { act: 'next' }, MediaTrackPrevious: { act: 'previous' }, MediaFastForward: { act: 'forward' }, MediaRewind: { act: 'rewind' },
  AudioVolumeUp: { act: 'louder' }, AudioVolumeDown: { act: 'quieter' }, AudioVolumeMute: { act: 'mute' }, ContextMenu: { act: 'menu' }, Info: { act: 'menu' },
};

/** What a key on a remote or a keyboard means, or nothing. [typing]: Backspace deletes a letter instead of going back. */
export function pressed(e: { key: string; keyCode: number }, typing = false): Press | undefined {
  if (e.key === 'Backspace') return typing ? undefined : { act: 'back' };
  return names[e.key] ?? codes[e.keyCode];
}
