import { useEffect, useState } from 'react';
import { HOSTED } from './mode';
import type { LyricLine } from './types';

/*
 * Lyrics in another script, written in Latin letters under each line: how they sound, not what they mean. Worked out by
 * this site's own api/letters, so only the hosted player offers it.
 */

const KEPT = 'noctorium.latinLetters';

/** Whether a line has letters other than Latin ones, so there is something to do. */
export const foreign = (text: string) => /(?=\p{L})[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

const answers = new Map<string, (string | null)[]>();

export function useLetters(lines: LyricLine[]) {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEPT) === '1'; } catch { return false; } });
  const [, answered] = useState(0);
  const [failed, setFailed] = useState(false);
  const offered = HOSTED && lines.some((line) => foreign(line.text));
  const words = offered ? JSON.stringify(lines.map((line) => line.text)) : '';

  useEffect(() => {
    setFailed(false);
    if (!on || !words || answers.has(words)) return;
    let gone = false;
    fetch('/api/letters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: `{"lines":${words}}` })
      .then(async (reply) => {
        if (!reply.ok) throw new Error(String(reply.status));
        const { lines: said } = await reply.json();
        if (answers.size > 50) answers.clear();
        answers.set(words, said);
        if (!gone) answered((n) => n + 1);
      })
      .catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [on, words]);

  const change = () => {
    try { localStorage.setItem(KEPT, on ? '0' : '1'); } catch { /* Kept for this visit only. */ }
    setOn(!on);
  };
  return { offered, on, change, failed: on && offered && failed, lines: on ? answers.get(words) : undefined };
}
