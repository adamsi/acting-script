import { json, route } from '@/lib/auth';
import { myAgreement, signAgreement } from '@/lib/agreements';

/** This account's agreement: whether it signed this year, and by when it must. */
export const GET = route(async (_req, _p, userId) => json(await myAgreement(userId)));

/** Signing the participation agreement. */
export const POST = route(async (req, _p, userId) => json(await signAgreement(userId, (await req.json().catch(() => ({}))) ?? {})));
