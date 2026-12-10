import { json, route } from '@/lib/auth';
import { openSlots } from '@/lib/meetings';

/** Admins open meetings for a day (and the next weeks). */
export const POST = route(async (req, _p, userId) => json(await openSlots(userId, (await req.json().catch(() => ({}))) ?? {})));
