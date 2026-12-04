import { describe, expect, it } from 'vitest';
import { encode, identify, read, SAMPLE_RATE, signature } from '../api/_lib/shazam';
import { downsample } from './songFind';

const tone = (hz: number, seconds: number) =>
  Int16Array.from({ length: SAMPLE_RATE * seconds }, (_, i) => Math.round(Math.sin((2 * Math.PI * hz * i) / SAMPLE_RATE) * 12000));

describe('Song Find on the hosted player', () => {
  it('gives a steady tone no peaks, and writes Shazam’s header around a band', () => {
    // A peak must stand above the frames before it; a tone that never changes never does.
    expect(signature(tone(1000, 4)).bands.every((b) => !b.length)).toBe(true);
    const bytes = encode({ samples: SAMPLE_RATE, bands: [[], [{ pass: 1, magnitude: 300, bin: 4000 }], [], []] });
    expect(bytes.length).toBe(56 + 8 + 8);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0xcafe2580);
    expect(view.getUint32(8, true)).toBe(bytes.length - 48);
    expect(bytes.length % 4).toBe(0);
  });

  it('has no fingerprint for silence, and reads a song only from a match', async () => {
    await expect(identify(new Int16Array(SAMPLE_RATE * 4))).resolves.toBeUndefined();
    expect(read({ matches: [], track: { title: 'x' } })).toBeUndefined();
    expect(read({
      matches: [{}],
      track: { title: 'Midnight City', subtitle: 'M83', images: { coverart: 'c' }, sections: [{ metadata: [{ title: 'Album', text: 'Hurry Up' }, { title: 'Released', text: '2011' }] }] },
    })).toEqual({ title: 'Midnight City', artist: 'M83', cover: 'c', page: undefined, album: 'Hurry Up', year: '2011' });
  });

  it('brings a 48 kHz microphone down to 16 kHz', () => {
    const out = downsample(Float32Array.from({ length: 48_000 }, () => 0.5), 48_000);
    expect(out.length).toBe(16_000);
    expect(out[100]).toBe(16384);
  });

  // NOCTORIUM_SONGFIND_CLIP=<16 kHz mono 16-bit raw file> asks the real Shazam.
  const clip = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.NOCTORIUM_SONGFIND_CLIP;
  it.runIf(!!clip)('recognises a real recording', async () => {
    const fs = 'node:fs';
    const bytes: Uint8Array = (await import(/* @vite-ignore */ fs)).readFileSync(clip);
    const song = await identify(new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 2)));
    console.log(song);
    expect(song?.title).toBeTruthy();
  }, 30_000);
});
