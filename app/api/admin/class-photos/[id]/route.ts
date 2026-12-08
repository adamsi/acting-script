import { json, route } from '@/lib/auth';
import { classWithEntries, deleteClass, updateClass } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

async function adminOnly(userId: string) {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
}

/** A class with its teachers and participants (without the photos themselves). */
export const GET = route<{ id: string }>(async (_req, { id }, userId) => {
  await adminOnly(userId);
  return json(await classWithEntries(id));
});

export const PATCH = route<{ id: string }>(async (req, { id }, userId) => {
  await adminOnly(userId);
  return json(await updateClass(id, (await req.json().catch(() => ({}))) ?? {}));
});

export const DELETE = route<{ id: string }>(async (_req, { id }, userId) => {
  await adminOnly(userId);
  await deleteClass(id);
  return json({ ok: true });
});
