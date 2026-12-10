import { json, route } from '@/lib/auth';
import { addCategory } from '@/lib/meetings';

/** Admins add a category of personal meetings. */
export const POST = route(async (req, _p, userId) => {
  await addCategory(userId, (await req.json().catch(() => ({}))) ?? {});
  return json({ ok: true });
});
