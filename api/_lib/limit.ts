const EACH_MINUTE = 40;
const asked = new Map<string, { since: number; count: number }>();
/** shortcut: counted by each running copy of this function, not all together; move it to a shared store if it is abused. */
export function tooMany(request: Request): boolean {
  const who = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const now = Date.now();
  if (asked.size > 5000) asked.clear();
  const seen = asked.get(who);
  if (!seen || now - seen.since > 60_000) {
    asked.set(who, { since: now, count: 1 });
    return false;
  }
  return ++seen.count > EACH_MINUTE;
}
