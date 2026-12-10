// Personal meetings (פגישות אישיות): what the server and the screens share. Pure.
// Days are 'YYYY-MM-DD' and times are minutes from midnight on the studio's clock (Israel).

export interface MeetingCategory {
  id: string;
  name: string;
  description: string;
  /** the usual length of its meetings, filled in when opening meetings for it */
  minutes: number;
}

export interface MeetingSlot {
  id: string;
  day: string;
  start: number;
  minutes: number;
  /** the kind of meeting, set by the admin who opened it (null if it has none) */
  categoryId: string | null;
  /** who booked it ('' = free). Students see names only on their own bookings. */
  bookedName: string;
  /** the kind it had when it was booked */
  bookedCategoryId: string | null;
  note: string;
  mine: boolean;
  booked: boolean;
}

export interface SlotPlan {
  /** first meeting starts at */
  start: number;
  /** the last meeting ends by */
  end: number;
  /** instead of an end time: this many meetings (0 or missing: fill until `end`) */
  count?: number;
  minutes: number;
  /** a break after every this many meetings; 0: no breaks */
  breakEvery: number;
  breakMinutes: number;
}

export const MAX_SLOTS_PER_DAY = 40;

/** The start times of the meetings of one day: meetings back to back, with a break after every `breakEvery` meetings. */
export function planSlots(p: SlotPlan): number[] {
  const out: number[] = [];
  const count = Math.min(p.count ?? 0, MAX_SLOTS_PER_DAY);
  const end = count > 0 ? 24 * 60 : p.end;
  if (!(p.minutes >= 5) || !(end > p.start)) return out;
  let t = p.start;
  while (t + p.minutes <= end && out.length < (count || MAX_SLOTS_PER_DAY)) {
    out.push(t);
    t += p.minutes;
    if (p.breakEvery > 0 && p.breakMinutes > 0 && out.length % p.breakEvery === 0) t += p.breakMinutes;
  }
  return out;
}

/** How long `count` meetings take from the first start to the last end, breaks included. */
export function planSpan(p: { count: number; minutes: number; breakEvery: number; breakMinutes: number }): number {
  if (p.count <= 0) return 0;
  const breaks = p.breakEvery > 0 && p.breakMinutes > 0 ? Math.floor((p.count - 1) / p.breakEvery) : 0;
  return p.count * p.minutes + breaks * p.breakMinutes;
}

/** The day and the minute now on the studio's clock. */
export function israelNow(now = new Date()): { day: string; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** True when the meeting has not started yet. */
export const upcoming = (s: { day: string; start: number }, now = israelNow()) => s.day > now.day || (s.day === now.day && s.start > now.minute);

/** Meetings of one day that follow each other (breaks included) as one block, for the studio's diary. */
export function meetingBlocks(slots: { day: string; start: number; minutes: number; booked: boolean }[], maxGap = 60) {
  const sorted = [...slots].sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
  const out: { day: string; start: number; end: number; total: number; booked: number }[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last && last.day === s.day && s.start - last.end <= maxGap) {
      last.end = Math.max(last.end, s.start + s.minutes);
      last.total++;
      last.booked += s.booked ? 1 : 0;
    } else out.push({ day: s.day, start: s.start, end: s.start + s.minutes, total: 1, booked: s.booked ? 1 : 0 });
  }
  return out;
}
