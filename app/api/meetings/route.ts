import { json, route } from '@/lib/auth';
import { meetingsFor } from '@/lib/meetings';

/** Categories and upcoming personal meetings, as this user may see them. */
export const GET = route(async (_req, _p, userId) => json(await meetingsFor(userId)));
