import { db } from './db';
import { HttpError } from './errors';
import { MAX_SLOTS_PER_DAY, israelNow, planSlots, upcoming, type MeetingCategory, type MeetingSlot } from './meetings-core';
import { isAdmin } from './plan';
import { addDays, isDay, occursOn } from './rehearsal-core';
import { nameOf } from './rehearsals';

/** A student can hold this many upcoming meetings at a time. */
const MAX_BOOKINGS = 3;
/** Meetings are shown this far ahead. */
const AHEAD_DAYS = 120;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const uuid = (v: unknown): string | null => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

async function adminOnly(userId: string) {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
}

type Row = { id: string; day: string; start_min: number; minutes: number; category_id: string | null; booked_by: string | null; booked_name: string; booked_category_id: string | null; note: string };

/** Categories, and the upcoming meetings: admins see them all with names; students see the free ones and their own. */
export async function meetingsFor(userId: string): Promise<{ admin: boolean; categories: MeetingCategory[]; slots: MeetingSlot[] }> {
  const admin = await isAdmin(userId);
  const sql = await db();
  const now = israelNow();
  // a year's old meetings are cleared on the way
  await sql`delete from meeting_slots where day < ${addDays(now.day, -365)}`;
  const categories = await sql`select id, name, description, minutes from meeting_categories order by created_at`;
  const rows = (await sql`
    select id, day, start_min, minutes, category_id, booked_by, booked_name, booked_category_id, note from meeting_slots
    where day >= ${now.day} and day <= ${addDays(now.day, AHEAD_DAYS)}
    order by day, start_min`) as unknown as Row[];
  const slots = rows
    .filter((r) => upcoming({ day: r.day, start: r.start_min }, now))
    .filter((r) => admin || !r.booked_by || r.booked_by === userId)
    .map((r) => {
      const mine = r.booked_by === userId;
      const show = admin || mine;
      return {
        id: r.id,
        day: r.day,
        start: r.start_min,
        minutes: r.minutes,
        categoryId: r.category_id,
        booked: !!r.booked_by,
        bookedName: show ? r.booked_name : '',
        bookedCategoryId: show ? r.booked_category_id : null,
        note: show ? r.note : '',
        mine,
      };
    });
  return { admin, categories: categories.map((c) => ({ id: c.id, name: c.name, description: c.description, minutes: c.minutes })), slots };
}

// ---------- admins ----------

function lengthOf(v: unknown): number {
  const m = Math.round(Number(v));
  if (!(m >= 5 && m <= 480)) throw new HttpError(400, 'bad_length', 'A meeting lasts 5 minutes to 8 hours.');
  return m;
}

type CategoryBody = { name?: unknown; description?: unknown; minutes?: unknown };

export async function addCategory(userId: string, body: CategoryBody): Promise<void> {
  await adminOnly(userId);
  const name = text(body.name, 60);
  if (!name) throw new HttpError(400, 'no_name', 'Write a name for the category.');
  const minutes = lengthOf(body.minutes);
  const sql = await db();
  await sql`insert into meeting_categories (name, description, minutes) values (${name}, ${text(body.description, 300)}, ${minutes})`;
}

export async function updateCategory(userId: string, id: string, body: CategoryBody): Promise<void> {
  await adminOnly(userId);
  const name = text(body.name, 60);
  if (!name || !uuid(id)) throw new HttpError(400, 'no_name', 'Write a name for the category.');
  const minutes = lengthOf(body.minutes);
  const sql = await db();
  await sql`update meeting_categories set name = ${name}, description = ${text(body.description, 300)}, minutes = ${minutes} where id = ${id}`;
}

/** Meetings that were for this category become open to any category. */
export async function deleteCategory(userId: string, id: string): Promise<void> {
  await adminOnly(userId);
  if (!uuid(id)) return;
  const sql = await db();
  await sql`delete from meeting_categories where id = ${id}`;
}

/**
 * Opens meetings: on a day (and the same weekday for the next weeks, if asked), from a start time,
 * meetings of a set length until an end time, with a break after every few meetings.
 * Meetings that would overlap ones already open on that day are skipped.
 */
export async function openSlots(userId: string, body: Record<string, unknown>): Promise<{ created: number; skipped: number }> {
  await adminOnly(userId);
  const day = body.day;
  const weeks = Math.round(Number(body.weeks ?? 1));
  const plan = {
    start: Math.round(Number(body.start)),
    end: Math.round(Number(body.end)),
    count: Math.max(0, Math.round(Number(body.count ?? 0))) || 0,
    minutes: lengthOf(body.minutes),
    breakEvery: Math.max(0, Math.round(Number(body.breakEvery ?? 0))),
    breakMinutes: Math.max(0, Math.round(Number(body.breakMinutes ?? 0))),
  };
  if (!isDay(day)) throw new HttpError(400, 'bad_date', 'Choose a day.');
  if (!(weeks >= 1 && weeks <= 12)) throw new HttpError(400, 'bad_weeks', 'Repeat for 1 to 12 weeks.');
  if (!(plan.start >= 0 && plan.start < 1440)) throw new HttpError(400, 'bad_time', 'Choose a start time.');
  if (plan.count > MAX_SLOTS_PER_DAY) throw new HttpError(400, 'bad_count', `Up to ${MAX_SLOTS_PER_DAY} meetings a day.`);
  if (!plan.count && !(plan.end <= 1440 && plan.end > plan.start)) throw new HttpError(400, 'bad_time', 'The end has to be after the start.');
  if (plan.breakMinutes > 240 || plan.breakEvery > MAX_SLOTS_PER_DAY) throw new HttpError(400, 'bad_break', 'Check the breaks.');
  const starts = planSlots(plan);
  if (!starts.length) throw new HttpError(400, 'no_slots', 'No meeting fits between these times.');
  const categoryId = uuid(body.categoryId);
  const sql = await db();
  // the admin sets the kind of each meeting; once there are kinds, every meeting has one
  const kinds = await sql`select id from meeting_categories`;
  if (kinds.length && !kinds.some((k) => k.id === categoryId)) throw new HttpError(400, 'bad_category', 'Choose the kind of meeting.');
  const now = israelNow();
  const last = addDays(day, (weeks - 1) * 7);
  // rehearsals booked in the studio: a meeting is not opened over one
  const rehearsals = (
    await sql`select day, start_min, end_min, weekly, until, skipped from rehearsals
      where day <= ${last} and (case when weekly then until is null or until >= ${day} else day >= ${day} end)`
  ).map((r) => ({ day: r.day as string, start: r.start_min as number, end: r.end_min as number, weekly: r.weekly as boolean, until: r.until as string | null, skipped: (r.skipped as string[]) ?? [] }));
  let created = 0;
  let skipped = 0;
  for (let w = 0; w < weeks; w++) {
    const d = addDays(day, w * 7);
    const existing = await sql`select start_min, minutes from meeting_slots where day = ${d}`;
    const busy = rehearsals.filter((r) => occursOn(r, d));
    for (const start of starts) {
      const end = start + plan.minutes;
      const overlaps = existing.some((e) => start < e.start_min + e.minutes && e.start_min < end) || busy.some((r) => start < r.end && r.start < end);
      if (overlaps || !upcoming({ day: d, start }, now)) {
        skipped++;
        continue;
      }
      await sql`insert into meeting_slots (day, start_min, minutes, category_id) values (${d}, ${start}, ${plan.minutes}, ${categoryId})`;
      created++;
    }
  }
  return { created, skipped };
}

export async function deleteSlot(userId: string, id: string): Promise<void> {
  await adminOnly(userId);
  if (!uuid(id)) return;
  const sql = await db();
  await sql`delete from meeting_slots where id = ${id}`;
}

// ---------- students ----------

/** A student takes a free meeting. Two students cannot take the same one: the first wins. */
export async function book(userId: string, id: string, body: { note?: unknown }): Promise<void> {
  if (!uuid(id)) throw new HttpError(404, 'not_found', 'No such meeting.');
  const sql = await db();
  const [slot] = await sql`select day, start_min, category_id, booked_by from meeting_slots where id = ${id}`;
  if (!slot || !upcoming({ day: slot.day, start: slot.start_min })) throw new HttpError(404, 'not_found', 'This meeting is no longer available.');
  if (slot.booked_by) throw new HttpError(409, 'taken', 'Someone else just took this meeting.');
  const now = israelNow();
  const mine = await sql`select day, start_min from meeting_slots where booked_by = ${userId} and day >= ${now.day}`;
  if (mine.filter((m) => upcoming({ day: m.day, start: m.start_min }, now)).length >= MAX_BOOKINGS)
    throw new HttpError(409, 'too_many_meetings', `You can hold up to ${MAX_BOOKINGS} upcoming meetings.`);
  const name = (await nameOf(userId)) || 'תלמיד/ה';
  const [row] = await sql`
    update meeting_slots set booked_by = ${userId}, booked_name = ${name}, booked_category_id = ${slot.category_id}, note = ${text(body.note, 300)}, booked_at = now()
    where id = ${id} and booked_by is null returning id`;
  if (!row) throw new HttpError(409, 'taken', 'Someone else just took this meeting.');
}

/** A student cancels their own meeting; an admin can cancel anyone's. The meeting is free again. */
export async function cancelBooking(userId: string, id: string): Promise<void> {
  if (!uuid(id)) return;
  const admin = await isAdmin(userId);
  const sql = await db();
  const res = admin
    ? await sql`update meeting_slots set booked_by = null, booked_name = '', booked_category_id = null, note = '', booked_at = null where id = ${id}`
    : await sql`update meeting_slots set booked_by = null, booked_name = '', booked_category_id = null, note = '', booked_at = null where id = ${id} and booked_by = ${userId}`;
  if (!res.count) throw new HttpError(404, 'not_found', 'No such meeting.');
}
