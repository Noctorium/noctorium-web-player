/*
 * Song Find for the hosted player: Shazam's fingerprint of what the page heard, and Shazam asked about it, as
 * Noctorium's Kotlin core and Song Find's Rust and Dart do (the algorithm SongRec worked out, GPL-3.0). Only the
 * fingerprint is sent to Shazam, never the sound; not an official service, so it may change without warning.
 */

export const SAMPLE_RATE = 16_000;
const MAX_SECONDS = 12;
const FFT_SIZE = 2048;
const BINS = FFT_SIZE / 2 + 1;
const HISTORY = 256;
const NEAR = [-10, -7, -4, -3, 1, 2, 5, 8];
const EARLIER = [-53, -45, 165, 172, 179, 186, 193, 200, 214, 221, 228, 235, 242, 249];

interface Peak { pass: number; magnitude: number; bin: number }
export interface Signature { samples: number; bands: Peak[][] }

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    for (let start = 0; start < n; start += length) {
      for (let k = 0; k < length / 2; k++) {
        const wr = Math.cos(angle * k), wi = Math.sin(angle * k);
        const a = start + k, b = a + length / 2;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

/** The signature of 16 kHz mono samples; only the first twelve seconds are used. */
export function signature(input: Int16Array): Signature {
  const count = Math.min(input.length, SAMPLE_RATE * MAX_SECONDS);
  const window = Float64Array.from({ length: FFT_SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (FFT_SIZE + 1)));
  const ring = new Int16Array(FFT_SIZE);
  const spectra = Array.from({ length: HISTORY }, () => new Float32Array(BINS));
  let spread = Array.from({ length: HISTORY }, () => new Float32Array(BINS));
  let ringAt = 0, spectraAt = 0, spreadAt = 0, written = 0, samples = 0;
  const re = new Float64Array(FFT_SIZE), im = new Float64Array(FFT_SIZE);
  const bands: Peak[][] = [[], [], [], []];
  const back = (at: number, by: number) => (((at + by) % HISTORY) + HISTORY) % HISTORY;
  const loudness = (v: number) => Math.log(Math.max(v, 1 / 64)) * 1477.3 + 6144;

  for (let at = 0; at + 128 <= count; at += 128) {
    samples += 128;
    ring.set(input.subarray(at, at + 128), ringAt);
    ringAt = (ringAt + 128) % FFT_SIZE;
    for (let i = 0; i < FFT_SIZE; i++) { re[i] = ring[(ringAt + i) % FFT_SIZE] * window[i]; im[i] = 0; }
    fft(re, im);
    const out = spectra[spectraAt];
    for (let i = 0; i < BINS; i++) out[i] = Math.max((re[i] * re[i] + im[i] * im[i]) / (1 << 17), 1e-10);
    spectraAt = (spectraAt + 1) % HISTORY;

    const next = Float32Array.from(spectra[back(spectraAt, -1)]);
    for (let i = 0; i <= BINS - 3; i++) next[i] = Math.max(next[i], next[i + 1], next[i + 2]);
    for (let i = 0; i < BINS; i++) {
      for (const before of [1, 3, 6]) {
        const former = spread[back(spreadAt, -before)];
        former[i] = Math.max(former[i], next[i]);
      }
    }
    spread[spreadAt] = next;
    spreadAt = (spreadAt + 1) % HISTORY;
    written++;
    if (written < 46) continue;

    const minus46 = spectra[back(spectraAt, -46)];
    const minus49 = spread[back(spreadAt, -49)];
    const pass = written - 46;
    for (let bin = 10; bin <= 1014; bin++) {
      const here = minus46[bin];
      if (here < 1 / 64 || here < minus49[bin - 1]) continue;
      let around = 0;
      for (const offset of NEAR) around = Math.max(around, minus49[bin + offset]);
      if (here <= around) continue;
      for (const offset of EARLIER) around = Math.max(around, spread[back(spreadAt, offset)][bin - 1]);
      if (here <= around) continue;
      const magnitude = loudness(here);
      const before = loudness(minus46[bin - 1]);
      const after = loudness(minus46[bin + 1]);
      const variation1 = magnitude * 2 - before - after;
      if (variation1 <= 0) continue;
      const variation2 = ((after - before) * 32) / variation1;
      const corrected = (bin * 64 + Math.trunc(variation2)) & 0xffff;
      const hz = corrected * (SAMPLE_RATE / 2 / 1024 / 64);
      const band = hz >= 250 && hz < 520 ? 0 : hz >= 520 && hz < 1450 ? 1 : hz >= 1450 && hz < 3500 ? 2 : hz >= 3500 && hz <= 5500 ? 3 : -1;
      if (band < 0) continue;
      bands[band].push({ pass, magnitude: Math.min(Math.max(Math.trunc(magnitude), 0), 0xffff), bin: corrected });
    }
  }
  return { samples, bands };
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** The signature in Shazam's binary format. */
export function encode(sig: Signature): Uint8Array {
  const peaks = sig.bands.reduce((n, b) => n + b.length, 0);
  const out = new DataView(new ArrayBuffer(128 + peaks * 10));
  let at = 0;
  const u32 = (v: number) => { out.setUint32(at, v >>> 0, true); at += 4; };
  u32(0xcafe2580); u32(0); u32(0); u32(0x94119c00); u32(0); u32(0); u32(0); u32(3 << 27); u32(0); u32(0);
  u32(sig.samples + Math.trunc(SAMPLE_RATE * 0.24)); u32((15 << 19) + 0x40000); u32(0x40000000); u32(0);
  sig.bands.forEach((band, index) => {
    if (!band.length) return;
    const packed: number[] = [];
    let pass = 0;
    for (const peak of band) {
      if (peak.pass - pass >= 255) {
        packed.push(0xff, peak.pass & 0xff, (peak.pass >>> 8) & 0xff, (peak.pass >>> 16) & 0xff, (peak.pass >>> 24) & 0xff);
        pass = peak.pass;
      }
      packed.push(peak.pass - pass, peak.magnitude & 0xff, peak.magnitude >>> 8, peak.bin & 0xff, peak.bin >>> 8);
      pass = peak.pass;
    }
    u32(0x60030040 + index);
    u32(packed.length);
    for (const b of packed) out.setUint8(at++, b);
    while (at % 4) out.setUint8(at++, 0);
  });
  const bytes = new Uint8Array(out.buffer, 0, at);
  out.setUint32(8, at - 48, true);
  out.setUint32(52, at - 48, true);
  out.setUint32(4, crc32(bytes.subarray(8)), true);
  return bytes;
}

export interface FoundSong { title: string; artist: string; album?: string; year?: string; cover?: string; page?: string }

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** The song in Shazam's answer, if it found one. */
export function read(reply: any): FoundSong | undefined {
  const track = reply?.track;
  if (!Array.isArray(reply?.matches) || !reply.matches.length || !track || typeof track !== 'object') return undefined;
  const title = text(track.title);
  if (!title) return undefined;
  const song: FoundSong = { title, artist: text(track.subtitle) ?? '', cover: text(track.images?.coverarthq) ?? text(track.images?.coverart), page: text(track.url) };
  for (const section of Array.isArray(track.sections) ? track.sections : []) {
    for (const item of Array.isArray(section?.metadata) ? section.metadata : []) {
      if (item?.title === 'Album') song.album ??= text(item.text);
      if (item?.title === 'Released') song.year ??= text(item.text);
    }
  }
  return song;
}

/** Shazam asked about [samples]: the song, or undefined when it does not know it. Throws when it cannot be asked. */
export async function identify(samples: Int16Array): Promise<FoundSong | undefined> {
  const sig = signature(samples);
  if (!sig.bands.some((b) => b.length)) return undefined;
  const now = Date.now();
  const id = () => crypto.randomUUID().toUpperCase();
  const url = `https://amp.shazam.com/discovery/v5/en/US/android/-/tag/${id()}/${id()}` +
    '?sync=true&webv3=true&sampling=true&connected=&shazamapiversion=v3&sharehub=true&video=v3';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 10; Pixel 3 Build/QQ3A.200805.001)', 'Content-Language': 'en_US' },
    body: JSON.stringify({
      geolocation: { altitude: 300, latitude: 45, longitude: 2 },
      signature: {
        samplems: Math.floor((sig.samples * 1000) / SAMPLE_RATE),
        timestamp: now,
        uri: `data:audio/vnd.shazam.sig;base64,${btoa(Array.from(encode(sig), (b) => String.fromCharCode(b)).join(''))}`,
      },
      timestamp: now,
      timezone: 'Europe/Paris',
    }),
  });
  if (!response.ok) throw new Error(`Shazam answered ${response.status}`);
  return read(await response.json());
}
