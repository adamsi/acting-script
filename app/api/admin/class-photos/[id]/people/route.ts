import { json, route } from '@/lib/auth';
import { setTeacher } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

/** The teacher or the assistant teacher of a class: name and photo. */
export const PUT = route<{ id: string }>(async (req, { id }, userId) => {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  return json(await setTeacher(id, (await req.json().catch(() => ({}))) ?? {}));
});
