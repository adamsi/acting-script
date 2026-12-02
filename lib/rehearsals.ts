import { clerkClient } from '@clerk/nextjs/server';
import { db } from './db';
import { HttpError } from './errors';
import { isAdmin } from './plan';
import { addDays, clash, clock, dateOf, isDay, slotProblem, type Rehearsal, type Slot } from './rehearsal-core';

type Row = { id: string; user_id: string; user_name: string; title: string; day: string; start_min: number; end_min: number; weekly: boolean; until: string | null; skipped: string[] };

const slotOf = (r: Row): Slot => ({ day: r.day, start: r.start_min, end: r.end_min, weekly: r.weekly, until: r.until, skipped: r.skipped ?? [] });

/** The name shown on a booking: the account's name, or the start of its email address. */
async function nameOf(userId: string): Promise<string> {
  try {
    const u = await (await clerkClient()).users.getUser(userId);
    const full = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
    return (full || u.username || u.emailAddresses[0]?.emailAddress.split('@')[0] || '').slice(0, 60);
  } catch (e) {
    console.error('could not read the user name from Clerk', e);
    return '';
  }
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
  return rows.map((r) => ({ id: r.id, user_name: r.user_name, title: r.title, ...slotOf(r), mine: r.user_id === userId, can_edit: r.user_id === userId || admin }));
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
  if (problem) throw new HttpError(400, 'bad_rehearsal', problem);
  return s;
}

const label = (day: string) => dateOf(day).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * Creates a booking (id = null) or changes one. The studio is one room, so a booking that overlaps
 * another one is refused. Only the person who booked, or an admin, may change a booking.
 */
export async function saveRehearsal(userId: string, id: string | null, body: Record<string, unknown>): Promise<string> {
  const s = clean(body);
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
    const others = (await tx`
      select id, user_name, title, day, start_min, end_min, weekly, until, skipped from rehearsals
      where (weekly and (until is null or until >= ${s.day})) or (not weekly and day >= ${s.day})`) as unknown as Row[];
    for (const o of others) {
      if (o.id === id) continue;
      const day = clash({ ...s, skipped }, slotOf(o));
      if (day) throw new HttpError(409, 'taken', `The studio is already booked on ${label(day)}, ${clock(o.start_min)}–${clock(o.end_min)}${o.user_name ? ` (${o.user_name})` : ''}.`);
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
