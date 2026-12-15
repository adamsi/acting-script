// The rehearsal diary: dates, repeats and clashes. Pure, shared by the server and the calendar.
// Days are 'YYYY-MM-DD' and times are minutes from midnight, both as on the studio's wall clock,
// so a weekly rehearsal stays at the same hour when the clocks change.

export interface Slot {
  /** the day of the rehearsal; for a weekly one, the first */
  day: string;
  start: number;
  end: number;
  weekly: boolean;
  /** last day a weekly rehearsal may fall on; null: no end */
  until: string | null;
  /** single days taken out of a weekly rehearsal */
  skipped: string[];
}

export interface Rehearsal extends Slot {
  id: string;
  /** who booked it: their name and picture, as their account has them now */
  user_name: string;
  user_image: string;
  title: string;
  mine: boolean;
  can_edit: boolean;
}

const DAY_MS = 86_400_000;
const toMs = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
const pad = (n: number) => String(n).padStart(2, '0');

export function isDay(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && fromMs(toMs(v)) === v;
}
function fromMs(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export const addDays = (day: string, n: number) => fromMs(toMs(day) + n * DAY_MS);
/** 0 = Sunday */
export const weekday = (day: string) => new Date(toMs(day)).getUTCDay();
/** The Sunday that starts the week of this day. */
export const weekStart = (day: string) => addDays(day, -weekday(day));
export const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY_MS);
/** Today on this device's clock. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
/** 1080 -> "18:00" */
export const clock = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
/** "18:30" -> 1110 (NaN when it is not a time) */
export function minutes(time: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}
/** For labels: a Date at noon UTC of that day (format it with timeZone: 'UTC'). */
export const dateOf = (day: string) => new Date(toMs(day) + DAY_MS / 2);

export function occursOn(s: Slot, day: string): boolean {
  if (s.skipped.includes(day)) return false;
  if (!s.weekly) return s.day === day;
  return day >= s.day && (!s.until || day <= s.until) && daysBetween(s.day, day) % 7 === 0;
}

/** The first day on which the two are in the studio at the same time, or null. */
export function clash(a: Slot, b: Slot): string | null {
  if (!(a.start < b.end && b.start < a.end)) return null;
  if (!a.weekly) return occursOn(b, a.day) && occursOn(a, a.day) ? a.day : null;
  if (!b.weekly) return occursOn(a, b.day) && occursOn(b, b.day) ? b.day : null;
  if (weekday(a.day) !== weekday(b.day)) return null;
  // Both weekly on the same weekday: the first week both have started, past the weeks either one skips.
  let day = a.day > b.day ? a.day : b.day;
  for (let i = 0; i <= a.skipped.length + b.skipped.length; i++, day = addDays(day, 7)) {
    if ((a.until && day > a.until) || (b.until && day > b.until)) return null;
    if (occursOn(a, day) && occursOn(b, day)) return day;
  }
  return null;
}

/**
 * The first day from which a booking is checked against the others: a weekly rehearsal that began in the
 * past is checked from its first date on or after this day, so bookings that are already over never stand
 * in the way of changing its hour.
 */
export function checkFrom(s: Pick<Slot, 'day' | 'weekly'>, from: string): string {
  if (!s.weekly || s.day >= from) return s.day;
  return addDays(s.day, Math.ceil(daysBetween(s.day, from) / 7) * 7);
}

export type SlotProblem = '' | 'bad_date' | 'bad_time' | 'bad_order' | 'bad_until';

/** What a booking must look like. Returns what is wrong with it, or '' when it is fine. */
export function slotProblem(s: Pick<Slot, 'day' | 'start' | 'end' | 'weekly' | 'until'>): SlotProblem {
  if (!isDay(s.day)) return 'bad_date';
  if (!Number.isInteger(s.start) || !Number.isInteger(s.end) || s.start < 0 || s.end > 1440) return 'bad_time';
  if (s.end <= s.start) return 'bad_order';
  if (s.weekly && s.until !== null && (!isDay(s.until) || s.until < s.day)) return 'bad_until';
  return '';
}
