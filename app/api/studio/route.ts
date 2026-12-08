import { json, route } from '@/lib/auth';
import { currentVisit, signIn } from '@/lib/studio-visits';

/** The signed-in participant's visit of the last day, if any. */
export const GET = route(async (_req, _params, userId) => json(await currentVisit(userId)));

/** Coming in: signing the studio rules. */
export const POST = route(async (req, _params, userId) => json(await signIn(userId, (await req.json().catch(() => ({}))) ?? {})));
