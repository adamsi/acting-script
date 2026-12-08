import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';
import { listVisits } from '@/lib/studio-visits';

/** Every studio visit of the last year with its signature. Admins only. */
export const GET = route(async (_req, _params, userId) => {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  return json(await listVisits());
});
