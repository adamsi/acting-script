import { clerkClient } from '@clerk/nextjs/server';
import { db } from './db';
import { HttpError } from './errors';
import { israeliId, LOCK_CHECKLIST, studioRulesText } from './studio-rules';

/** A visit to the studio: the signature when coming in, and the locking checklist when leaving. */
export interface StudioVisit {
  id: string;
  name: string;
  /** Israeli ID number (ת"ז), 9 digits */
  idNumber: string;
  signedAt: string;
  lockedAt: string | null;
  checklist: string[] | null;
}
export interface StudioVisitFull extends StudioVisit {
  accountName: string;
  /** the signature, as a PNG data URL */
  signature: string;
}

/** Signatures are kept for a year. */
const KEEP = '1 year';
/** A visit can be locked up to this long after signing. */
const OPEN_HOURS = 24;
/** A drawn signature as a PNG data URL: at most this many characters. */
const MAX_SIGNATURE = 400_000;

async function purge(sql: Awaited<ReturnType<typeof db>>) {
  await sql`delete from studio_visits where signed_at < now() - ${KEEP}::interval`;
}

const visit = (r: Record<string, unknown>): StudioVisit => ({
  id: r.id as string,
  name: r.name as string,
  idNumber: (r.id_number as string) ?? '',
  signedAt: new Date(r.signed_at as string).toISOString(),
  lockedAt: r.locked_at ? new Date(r.locked_at as string).toISOString() : null,
  checklist: (r.checklist as string[] | null) ?? null,
});

async function accountName(userId: string): Promise<{ name: string; email: string }> {
  try {
    const u = await (await clerkClient()).users.getUser(userId);
    return { name: [u.firstName, u.lastName].filter(Boolean).join(' ').trim(), email: u.emailAddresses[0]?.emailAddress ?? '' };
  } catch {
    return { name: '', email: '' };
  }
}

/** Stage 1: the participant signs the studio rules on coming in. */
export async function signIn(userId: string, body: { name?: unknown; idNumber?: unknown; signature?: unknown; accepted?: unknown }): Promise<StudioVisit> {
  const name = typeof body.name === 'string' ? body.name.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const signature = typeof body.signature === 'string' ? body.signature : '';
  if (body.accepted !== true) throw new HttpError(400, 'not_accepted', 'Accept the studio rules first.');
  if (name.length < 2) throw new HttpError(400, 'no_name', 'Write your full name.');
  const idNumber = israeliId(body.idNumber);
  if (!idNumber) throw new HttpError(400, 'bad_id', 'Write a valid ID number.');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > MAX_SIGNATURE) throw new HttpError(400, 'no_signature', 'Sign in the box.');
  const sql = await db();
  await purge(sql);
  const who = await accountName(userId);
  const [row] = await sql`
    insert into studio_visits (user_id, name, id_number, account_name, signature, rules)
    values (${userId}, ${name}, ${idNumber}, ${[who.name, who.email].filter(Boolean).join(' · ')}, ${signature}, ${studioRulesText()})
    returning id, name, id_number, signed_at, locked_at, checklist`;
  return visit(row);
}

/** The participant's latest visit (signed in the last day), so they can come back to lock up. */
export async function currentVisit(userId: string): Promise<StudioVisit | null> {
  const sql = await db();
  const [row] = await sql`
    select id, name, id_number, signed_at, locked_at, checklist from studio_visits
    where user_id = ${userId} and signed_at > now() - ${`${OPEN_HOURS} hours`}::interval
    order by signed_at desc limit 1`;
  return row ? visit(row) : null;
}

/** Stage 2: the locking checklist, every item ticked. */
export async function lockUp(userId: string, id: string, body: { checklist?: unknown }): Promise<StudioVisit> {
  const ticked = Array.isArray(body.checklist) ? body.checklist.filter((x): x is string => typeof x === 'string') : [];
  if (!LOCK_CHECKLIST.every((item) => ticked.includes(item.id))) throw new HttpError(400, 'checklist', 'Tick every item first.');
  const sql = await db();
  const [row] = await sql`
    update studio_visits set locked_at = now(), checklist = ${sql.json(LOCK_CHECKLIST.map((i) => i.id))}
    where id = ${id} and user_id = ${userId} and locked_at is null and signed_at > now() - ${`${OPEN_HOURS} hours`}::interval
    returning id, name, id_number, signed_at, locked_at, checklist`;
  if (!row) throw new HttpError(404, 'not_found', 'There is no open visit to lock.');
  return visit(row);
}

/** Every visit of the last year, newest first, with the signatures. For admins. */
export async function listVisits(): Promise<StudioVisitFull[]> {
  const sql = await db();
  await purge(sql);
  const rows = await sql`select id, name, id_number, account_name, signature, signed_at, locked_at, checklist from studio_visits order by signed_at desc limit 500`;
  return rows.map((r) => ({ ...visit(r), accountName: r.account_name as string, signature: r.signature as string }));
}
