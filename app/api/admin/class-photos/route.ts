import { json, route } from '@/lib/auth';
import { createClass, listClasses } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

async function adminOnly(userId: string) {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
}

/** Every class photo. Admins only. */
export const GET = route(async (_req, _p, userId) => {
  await adminOnly(userId);
  return json(await listClasses());
});

/** A new class: course, month, year. */
export const POST = route(async (req, _p, userId) => {
  await adminOnly(userId);
  return json(await createClass(userId, (await req.json().catch(() => ({}))) ?? {}));
});
