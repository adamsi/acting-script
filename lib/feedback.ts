import { db } from './db';
import { HttpError } from './errors';
import { MAX_FEEDBACK, type Feedback, type FeedbackKind } from './feedback-types';

/** Messages one account can send in a day. */
const MAX_PER_DAY = 20;

/** Stores a fault report or an improvement suggestion from a user. */
export async function addFeedback(userId: string, body: { kind?: unknown; message?: unknown; page?: unknown }, device: string) {
  const kind = body.kind === 'bug' || body.kind === 'idea' ? body.kind : null;
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, MAX_FEEDBACK) : '';
  if (!kind) throw new HttpError(400, 'bad_kind', 'Unknown kind of message.');
  if (message.length < 3) throw new HttpError(400, 'empty_message', 'Write a few words first.');
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from feedback where user_id = ${userId} and created_at > now() - interval '1 day'`;
  if (n >= MAX_PER_DAY) throw new HttpError(429, 'feedback_limit', 'Too many messages today. Try again tomorrow.');
  const page = typeof body.page === 'string' ? body.page.slice(0, 200) : '';
  await sql`insert into feedback (user_id, kind, message, page, device) values (${userId}, ${kind}, ${message}, ${page}, ${device.slice(0, 300)})`;
}

/** The newest messages, the ones not handled yet first. For admins. */
export async function listFeedback(emails: (ids: string[]) => Promise<Map<string, string>>): Promise<Feedback[]> {
  const sql = await db();
  const rows = await sql`select id, user_id, kind, message, page, device, handled, created_at from feedback order by handled, created_at desc limit 200`;
  const byId = await emails([...new Set(rows.map((r) => r.user_id as string))]);
  return rows.map((r) => ({
    id: r.id as string,
    userId: r.user_id as string,
    email: byId.get(r.user_id as string) ?? null,
    kind: r.kind as FeedbackKind,
    message: r.message as string,
    page: r.page as string,
    device: r.device as string,
    handled: r.handled as boolean,
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}

export async function setFeedbackHandled(id: string, handled: boolean) {
  const sql = await db();
  await sql`update feedback set handled = ${handled} where id = ${id}`;
}

export async function deleteFeedback(id: string) {
  const sql = await db();
  await sql`delete from feedback where id = ${id}`;
}
