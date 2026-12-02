import { json, route } from '@/lib/auth';
import { deleteRehearsal, saveRehearsal } from '@/lib/rehearsals';

type P = { id: string };

export const PUT = route<P>(async (req, { id }, userId) => json({ id: await saveRehearsal(userId, id, await req.json()) }));

/** ?scope=one|following|all and ?day= choose how much of a weekly rehearsal is cancelled. */
export const DELETE = route<P>(async (req, { id }, userId) => {
  const q = new URL(req.url).searchParams;
  await deleteRehearsal(userId, id, q.get('scope') ?? 'all', q.get('day') ?? '');
  return json({ ok: true });
});
