import { json, route } from '@/lib/auth';
import { lockUp } from '@/lib/studio-visits';

/** Leaving: the locking checklist for this visit. */
export const PUT = route<{ id: string }>(async (req, { id }, userId) => json(await lockUp(userId, id, (await req.json().catch(() => ({}))) ?? {})));
