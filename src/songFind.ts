/** Song Find's sound: 16 kHz mono 16-bit, what Shazam's fingerprint is made from. */
export const SONG_FIND_RATE = 16_000;

/** The playlist TikTok links' songs go into, as on every Noctorium. */
export const FROM_TIKTOK = 'From TikTok';

/** The TikTok video link in [text], if there is one: a video, or a short link to one. */
export function findTikTok(text: string): string | undefined {
  return /https?:\/\/(?:(?:www|m)\.)?(?:tiktok\.com\/@[\w.-]+\/(?:video|photo)\/\d+|tiktok\.com\/t\/\w+|(?:vm|vt)\.tiktok\.com\/\w+)[^\s]*/i
    .exec(text)?.[0].replace(/[.,)"']+$/, '');
}

/** [input] at [rate], as 16 kHz 16-bit samples: each output sample the mean of the input samples it covers. */
export function downsample(input: Float32Array, rate: number): Int16Array {
  const step = rate / SONG_FIND_RATE;
  const out = new Int16Array(Math.floor(input.length / step));
  for (let i = 0; i < out.length; i++) {
    const from = Math.floor(i * step), to = Math.max(from + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = from; j < to; j++) sum += input[j];
    out[i] = Math.max(-32768, Math.min(32767, Math.round((sum / (to - from)) * 32767)));
  }
  return out;
}
