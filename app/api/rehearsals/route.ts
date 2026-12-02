import { json, route } from '@/lib/auth';
import { listRehearsals, saveRehearsal } from '@/lib/rehearsals';

/** The rehearsals between ?from= and ?to= (days, YYYY-MM-DD). Everyone sees every booking. */
export const GET = route(async (req, _params, userId) => {
  const q = new URL(req.url).searchParams;
  return json(await listRehearsals(userId, q.get('from') ?? '', q.get('to') ?? ''));
});

export const POST = route(async (req, _params, userId) => json({ id: await saveRehearsal(userId, null, await req.json()) }));
