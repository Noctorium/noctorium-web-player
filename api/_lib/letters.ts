import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import * as koreanLetters from '@romanize/korean';
import anyAscii from 'any-ascii';
import kuromoji, { type IpadicFeatures, type Tokenizer } from 'kuromoji';
import { pinyin } from 'pinyin-pro';
import { toRomaji } from 'wanakana';

/*
 * A song's lines written in Latin letters, so somebody who cannot read the script can sing along: how the words
 * sound, not what they mean. Everything is worked out here, from dictionaries that come with the function; no other
 * service is asked, and nothing is kept.
 */

// Its exports have no names plain Node can see, only a default that its types do not mention.
const { romanize: korean } = (koreanLetters as { default?: typeof koreanLetters }).default ?? koreanLetters;

const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HAN = /\p{Script=Han}/u;
const HANGUL = /\p{Script=Hangul}/u;

/** Letters of a script other than Latin: the lines that need this at all. */
export const foreign = (line: string): boolean => /\p{L}/u.test(line.replace(/\p{Script=Latin}/gu, ''));

let dictionary: Promise<Tokenizer<IpadicFeatures>> | undefined;
/** The Japanese dictionary, read once for as long as this function stays warm: about a second. */
function tokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  return (dictionary ??= new Promise<Tokenizer<IpadicFeatures>>((resolve, reject) => {
    const home = dirname(createRequire(import.meta.url).resolve('kuromoji/package.json'));
    kuromoji.builder({ dicPath: join(home, 'dict') }).build((error, built) => (error ? reject(error) : resolve(built)));
  }).catch((error) => {
    dictionary = undefined;
    throw error;
  }));
}

/** The particles said otherwise than they are written. */
const SAID: Record<string, string> = { は: 'ワ', へ: 'エ', を: 'オ' };

async function japanese(line: string): Promise<string> {
  const words: string[] = [];
  let joins = false;
  for (const token of (await tokenizer()).tokenize(line)) {
    const kana = (token.pos === '助詞' && SAID[token.surface_form]) || (token.reading && token.reading !== '*' ? token.reading : token.surface_form);
    // An ending is part of the word before it (言っ + た), or a doubled consonant would be left without its second half.
    const ending = token.pos === '助動詞' || token.pos_detail_1 === '接続助詞' || token.pos_detail_1 === '接尾' || token.pos_detail_1 === '非自立';
    if (words.length && (joins || (ending && !/\s$/.test(words[words.length - 1])))) words[words.length - 1] += kana;
    else words.push(kana);
    joins = /[っッ]$/.test(kana);
  }
  return words.map((w) => toRomaji(w)).join(' ');
}

const tidy = (line: string) => line.replace(/\s+/g, ' ').replace(/\s+([,.!?;:)\]'’”])/g, '$1').replace(/([([“])\s+/g, '$1').trim();

/** Each of `lines` in Latin letters; null where it already is, or has no words. */
export async function inLatin(lines: string[]): Promise<(string | null)[]> {
  // Chinese and Japanese share their characters; a song with any kana in it is Japanese throughout.
  const isJapanese = lines.some((line) => KANA.test(line));
  return Promise.all(lines.map(async (line) => {
    if (!foreign(line)) return null;
    let out = line;
    if (isJapanese && (KANA.test(out) || HAN.test(out))) out = await japanese(out);
    if (HANGUL.test(out)) out = out.replace(/[\p{Script=Hangul}\s]+/gu, (run) => (HANGUL.test(run) ? ` ${korean(run.trim())} ` : run));
    if (HAN.test(out)) out = pinyin(out, { nonZh: 'consecutive' });
    // Cyrillic, Greek and the rest, letter by letter. Pinyin's accents are Latin already and stay.
    out = out.replace(/[^\p{Script=Latin}\p{M}\p{N}\p{P}\p{S}\s]+/gu, (run) => anyAscii(run));
    return tidy(out);
  }));
}
