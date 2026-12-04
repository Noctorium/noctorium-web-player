import { BROWSER_AGENT, Upstream } from './common.js';

/*
 * A TikTok video's sound, read from its page as a browser reads it, as Noctorium's Kotlin core does: the song's
 * title and who it is by, or "original sound", and the sound's own address. TikTok changes its pages often; a
 * page that cannot be read is said plainly, never worked around.
 */

export interface TikTokSound { title: string; author: string; original: boolean; caption: string; audioUrl?: string }

const LINK = /^https?:\/\/(?:(?:www|m)\.)?(?:tiktok\.com\/@[\w.-]+\/(?:video|photo)\/\d+|tiktok\.com\/t\/\w+|(?:vm|vt)\.tiktok\.com\/\w+)/i;

export function isTikTok(url: string): boolean {
  return LINK.test(url);
}

/** The sound in a video page, or undefined when the page has none to give. */
export function read(html: string): TikTokSound | undefined {
  const data = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!data) return undefined;
  let root: any;
  try { root = JSON.parse(data); } catch { return undefined; }
  const item = root?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
  const music = item?.music;
  const title = typeof music?.title === 'string' ? music.title.trim() : '';
  if (!title) return undefined;
  return {
    title,
    author: typeof music.authorName === 'string' ? music.authorName.trim() : '',
    original: music.original === true || /^(original sound|som original)\b/i.test(title),
    caption: typeof item.desc === 'string' ? item.desc : '',
    audioUrl: typeof music.playUrl === 'string' && music.playUrl.startsWith('https://') ? music.playUrl : undefined,
  };
}

export async function open(url: string): Promise<TikTokSound> {
  if (!isTikTok(url)) throw new Upstream('That is not a TikTok video link');
  const response = await fetch(url, { headers: { 'User-Agent': BROWSER_AGENT, Accept: 'text/html', 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Upstream(`TikTok answered ${response.status} for that link`);
  const sound = read(await response.text());
  if (!sound) throw new Upstream('TikTok’s page for that video could not be read: it may be private or removed');
  return sound;
}

/** The sound itself, fetched for the page, which cannot fetch it from TikTok's servers itself. */
export async function audio(url: string): Promise<Response> {
  const sound = await open(url);
  if (!sound.audioUrl) throw new Upstream('TikTok gives no audio for that sound');
  const response = await fetch(sound.audioUrl, { headers: { 'User-Agent': BROWSER_AGENT, Referer: 'https://www.tiktok.com/' }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok || !response.body) throw new Upstream(`TikTok answered ${response.status} for the sound`);
  return new Response(response.body, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? 'audio/mpeg', 'Cache-Control': 'no-store' } });
}
