import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { listFeedback } from '@/lib/feedback';
import { emailsOf, isAdmin } from '@/lib/plan';

/** Users' fault reports and suggestions. Admins only. */
export const GET = route(async (_req, _params, userId) => {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  return json(await listFeedback(emailsOf));
});
