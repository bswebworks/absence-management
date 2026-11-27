/** Date helpers working on 'YYYY-MM-DD' strings (local time, no time zone surprises). */

export const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = (): string => iso(new Date());

export const parse = (s: string): Date => new Date(s + 'T00:00:00');

export const addDays = (s: string, n: number): string => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };

const isWeekend = (s: string) => [0, 6].includes(parse(s).getDay());

/** Monday-Friday days from..to (inclusive), not counting the given holidays. */
export function workingDays(from: string, to: string, holidays: string[] = []): number {
  if (!from || !to || to < from) return 0;
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (!isWeekend(d) && !holidays.includes(d)) n++;
  return n;
}

/** the next working day on or after `s` */
export function nextWorkingDay(s = today(), holidays: string[] = []): string {
  let d = s;
  while (isWeekend(d) || holidays.includes(d)) d = addDays(d, 1);
  return d;
}

export const overlaps = (aFrom: string, aTo: string, bFrom: string, bTo: string): boolean => aFrom <= bTo && bFrom <= aTo;

export const pretty = (s: string): string =>
  s ? parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
