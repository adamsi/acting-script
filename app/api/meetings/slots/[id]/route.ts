import { json, route } from '@/lib/auth';
import { deleteSlot } from '@/lib/meetings';

/** Admins remove a meeting from the schedule. */
export const DELETE = route<{ id: string }>(async (_req, { id }, userId) => {
  await deleteSlot(userId, id);
  return json({ ok: true });
});
