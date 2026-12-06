import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { deleteFeedback, setFeedbackHandled } from '@/lib/feedback';
import { isAdmin } from '@/lib/plan';

type P = { id: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function admin(userId: string, id: string) {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  if (!UUID.test(id)) throw new HttpError(404, 'not_found', 'Not found');
}

/** Marks a message as handled (or not). */
export const PATCH = route<P>(async (req, { id }, userId) => {
  await admin(userId, id);
  const body = await req.json().catch(() => ({}));
  await setFeedbackHandled(id, body?.handled !== false);
  return json({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }, userId) => {
  await admin(userId, id);
  await deleteFeedback(id);
  return json({ ok: true });
});
