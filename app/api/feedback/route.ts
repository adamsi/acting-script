import { json, route } from '@/lib/auth';
import { addFeedback } from '@/lib/feedback';

/** A fault report or an improvement suggestion from the signed-in user. Only admins can read them. */
export const POST = route(async (req, _params, userId) => {
  await addFeedback(userId, (await req.json().catch(() => ({}))) ?? {}, req.headers.get('user-agent') ?? '');
  return json({ ok: true });
});
