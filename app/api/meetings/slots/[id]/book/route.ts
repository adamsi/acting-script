import { json, route } from '@/lib/auth';
import { book, cancelBooking } from '@/lib/meetings';

/** A student takes this meeting. */
export const POST = route<{ id: string }>(async (req, { id }, userId) => {
  await book(userId, id, (await req.json().catch(() => ({}))) ?? {});
  return json({ ok: true });
});

/** Cancels the booking: the student's own, or anyone's for an admin. */
export const DELETE = route<{ id: string }>(async (_req, { id }, userId) => {
  await cancelBooking(userId, id);
  return json({ ok: true });
});
