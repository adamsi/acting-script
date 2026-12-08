import { json, route } from '@/lib/auth';
import { deleteEntry, updateEntry } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

async function adminOnly(userId: string) {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
}

/** Fixing a participant's name, ID number or email. */
export const PATCH = route<{ entryId: string }>(async (req, { entryId }, userId) => {
  await adminOnly(userId);
  return json(await updateEntry(entryId, (await req.json().catch(() => ({}))) ?? {}));
});

export const DELETE = route<{ entryId: string }>(async (_req, { entryId }, userId) => {
  await adminOnly(userId);
  await deleteEntry(entryId);
  return json({ ok: true });
});
