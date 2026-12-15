import { clerkClient } from '@clerk/nextjs/server';
import { db } from './db';
import { HttpError } from './errors';
import { isAdmin } from './plan';
import { statusOf } from './agreements';
import { israelNow, meetingBlocks } from './meetings-core';
import { addDays, checkFrom, clash, clock, dateOf, isDay, slotProblem, type Rehearsal, type Slot } from './rehearsal-core';

type Row = { id: string; user_id: string; user_name: string; title: string; day: string; start_min: number; end_min: number; weekly: boolean; until: string | null; skipped: string[] };

const slotOf = (r: Row): Slot => ({ day: r.day, start: r.start_min, end: r.end_min, weekly: r.weekly, until: r.until, skipped: r.skipped ?? [] });

/** The name shown on a booking: the account's name, or the start of its email address. */
export async function nameOf(userId: string): Promise<string> {
  try {
    return displayName(await (await clerkClient()).users.getUser(userId));
  } catch (e) {
    console.error('could not read the user name from Clerk', e);
    return '';
  }
}

type Profile = { name: string; image: string; at: number };
const profiles = new Map<string, Profile>();
const PROFILE_TTL = 5 * 60_000;

const displayName = (u: { firstName: string | null; lastName: string | null; username: string | null; emailAddresses: { emailAddress: string }[] }) =>
  ([u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.username || u.emailAddresses[0]?.emailAddress.split('@')[0] || '').slice(0, 60);

/**
 * The name and picture of each of these users, from their accounts, so a booking always shows them as
 * they are now. Kept for a few minutes; users that cannot be looked up are left out.
 */
async function profilesOf(userIds: string[]): Promise<Map<string, Profile>> {
  const now = Date.now();
  const missing = [...new Set(userIds)].filter((id) => !(now - (profiles.get(id)?.at ?? 0) < PROFILE_TTL));
  try {
    const client = missing.length ? await clerkClient() : null;
    for (let i = 0; client && i < missing.length; i += 100) {
      const page = await client.users.getUserList({ userId: missing.slice(i, i + 100), limit: 100 });
      for (const u of page.data) profiles.set(u.id, { name: displayName(u), image: u.imageUrl || '', at: now });
    }
  } catch (e) {
    console.error('could not read users from Clerk; bookings show the names they were made with', e);
  }
  return profiles;
}

/** The personal meetings between the two days, as blocks of the studio's time (they show in the diary and keep the studio taken). */
async function meetingTime(sql: Awaited<ReturnType<typeof db>>, from: string, to: string | null) {
  const rows = to
    ? await sql`select day, start_min, minutes, booked_by from meeting_slots where day >= ${from} and day <= ${to}`
    : await sql`select day, start_min, minutes, booked_by from meeting_slots where day >= ${from}`;
  return meetingBlocks(rows.map((r) => ({ day: r.day as string, start: r.start_min as number, minutes: r.minutes as number, booked: !!r.booked_by })));
}

/** Every rehearsal that falls, or may fall, between the two days. */
export async function listRehearsals(userId: string, from: string, to: string): Promise<Rehearsal[]> {
  if (!isDay(from) || !isDay(to)) throw new HttpError(400, 'bad_range', 'Bad dates.');
  const sql = await db();
  const rows = (await sql`
    select id, user_id, user_name, title, day, start_min, end_min, weekly, until, skipped from rehearsals
    where day <= ${to} and (case when weekly then until is null or until >= ${from} else day >= ${from} end)
    order by day, start_min`) as unknown as Row[];
  const admin = rows.some((r) => r.user_id !== userId) && (await isAdmin(userId));
  const who = await profilesOf(rows.map((r) => r.user_id));
  const rehearsals: Rehearsal[] = rows.map((r) => ({ id: r.id, user_name: who.get(r.user_id)?.name || r.user_name, user_image: who.get(r.user_id)?.image ?? '', title: r.title, ...slotOf(r), mine: r.user_id === userId, can_edit: r.user_id === userId || admin }));
  // each personal meeting on its own, with the name of the student who booked it
  const slots = await sql`
    select m.id, m.day, m.start_min, m.minutes, m.booked_by, m.booked_name, c.name as category
    from meeting_slots m left join meeting_categories c on c.id = m.category_id
    where m.day >= ${from} and m.day <= ${to} order by m.day, m.start_min`;
  const students = await profilesOf(slots.map((m) => m.booked_by as string).filter(Boolean));
  const meetings: Rehearsal[] = slots.map((m) => ({
    id: `meeting-${m.id}`,
    user_name: m.booked_by ? students.get(m.booked_by)?.name || m.booked_name : 'פגישה אישית – פנוי',
    user_image: m.booked_by ? students.get(m.booked_by)?.image ?? '' : '',
    title: m.category ? `פגישה אישית · ${m.category}` : 'פגישה אישית',
    day: m.day,
    start: m.start_min,
    end: m.start_min + m.minutes,
    weekly: false,
    until: null,
    skipped: [],
    mine: m.booked_by === userId,
    can_edit: false,
  }));
  return [...rehearsals, ...meetings].sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
}

/** Reads a booking sent by the calendar. Throws when something is missing or impossible. */
function clean(body: Record<string, unknown>): Omit<Slot, 'skipped'> & { title: string } {
  const weekly = body.weekly === true;
  const s = {
    title: String(body.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
    day: String(body.day ?? ''),
    start: Number(body.start),
    end: Number(body.end),
    weekly,
    until: weekly && body.until ? String(body.until) : null,
  };
  const problem = slotProblem(s);
  if (problem) throw new HttpError(400, problem, 'This rehearsal cannot be saved: check the date and the hours.');
  return s;
}

const label = (day: string) => dateOf(day).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * Creates a booking (id = null) or changes one. The studio is one room, so a booking that overlaps
 * another one is refused. Only the person who booked, or an admin, may change a booking.
 */
export async function saveRehearsal(userId: string, id: string | null, body: Record<string, unknown>): Promise<string> {
  const s = clean(body);
  if (!id && body.accepted !== true) throw new HttpError(400, 'not_accepted', 'Accept the studio terms of use to book.');
  // booking (or changing a booking) needs this year's participation agreement once its week to sign is over
  if ((await statusOf(userId)).blocked) throw new HttpError(403, 'agreement_required', 'Sign the participation agreement to book rehearsals.');
  const sql = await db();
  const userName = id ? '' : await nameOf(userId);
  return await sql.begin(async (tx) => {
    // One booking at a time, so two people cannot take the same hour at the same moment.
    await tx`select pg_advisory_xact_lock(74210)`;
    let skipped: string[] = [];
    if (id) {
      const [own] = (await tx`select user_id, skipped from rehearsals where id = ${id}`) as unknown as Row[];
      if (!own) throw new HttpError(404, 'not_found', 'This rehearsal no longer exists.');
      if (own.user_id !== userId && !(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Only the person who booked can change this rehearsal.');
      skipped = s.weekly ? (own.skipped ?? []) : [];
    }
    // Only the weeks still to come can clash: a weekly rehearsal that started months ago may move to a new
    // hour even if someone else used that hour on a day that is already past.
    const check = { ...s, skipped, day: checkFrom(s, israelNow().day) };
    const others = (await tx`
      select id, user_id, user_name, title, day, start_min, end_min, weekly, until, skipped from rehearsals
      where (weekly and (until is null or until >= ${check.day})) or (not weekly and day >= ${check.day})`) as unknown as Row[];
    for (const o of others) {
      if (o.id === id) continue;
      const day = clash(check, slotOf(o));
      if (!day) continue;
      const by = (await profilesOf([o.user_id])).get(o.user_id)?.name || o.user_name;
      throw new HttpError(409, 'taken', `The studio is already booked on ${label(day)}, ${clock(o.start_min)}–${clock(o.end_min)}${by ? ` (${by})` : ''}.`, { day, start: o.start_min, end: o.end_min, by });
    }
    for (const m of await meetingTime(tx as unknown as Awaited<ReturnType<typeof db>>, check.day, s.weekly ? s.until : s.day)) {
      const day = clash(check, { day: m.day, start: m.start, end: m.end, weekly: false, until: null, skipped: [] });
      if (day) throw new HttpError(409, 'taken', `The studio is taken by personal meetings on ${label(day)}, ${clock(m.start)}–${clock(m.end)}.`, { day, start: m.start, end: m.end, by: 'פגישות אישיות' });
    }
    if (id) {
      await tx`update rehearsals set title = ${s.title}, day = ${s.day}, start_min = ${s.start}, end_min = ${s.end},
               weekly = ${s.weekly}, until = ${s.until}, skipped = ${tx.json(skipped)} where id = ${id}`;
      return id;
    }
    const [row] = await tx`
      insert into rehearsals (user_id, user_name, title, day, start_min, end_min, weekly, until)
      values (${userId}, ${userName}, ${s.title}, ${s.day}, ${s.start}, ${s.end}, ${s.weekly}, ${s.until}) returning id`;
    return row.id as string;
  });
}

/**
 * Cancels a booking. For a weekly one: only the rehearsal of one day ('one'), that day and every later
 * one ('following'), or all of them ('all').
 */
export async function deleteRehearsal(userId: string, id: string, scope: string, day: string): Promise<void> {
  const sql = await db();
  const [r] = (await sql`select user_id, day, weekly, skipped from rehearsals where id = ${id}`) as unknown as Row[];
  if (!r) return;
  if (r.user_id !== userId && !(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Only the person who booked can cancel this rehearsal.');
  if (r.weekly && scope !== 'all') {
    if (!isDay(day)) throw new HttpError(400, 'bad_day', 'Bad date.');
    if (scope === 'one') {
      await sql`update rehearsals set skipped = ${sql.json([...new Set([...(r.skipped ?? []), day])])} where id = ${id}`;
      return;
    }
    if (scope === 'following' && day > r.day) {
      await sql`update rehearsals set until = ${addDays(day, -1)} where id = ${id}`;
      return;
    }
  }
  await sql`delete from rehearsals where id = ${id}`;
}
