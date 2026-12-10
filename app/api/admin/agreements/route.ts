import { json, route } from '@/lib/auth';
import { agreementsReport } from '@/lib/agreements';

/** Admins: who signed the participation agreement (with the signatures) and who has not. ?year= for an earlier year. */
export const GET = route(async (req, _p, userId) => {
  const year = Number(new URL(req.url).searchParams.get('year')) || undefined;
  return json(await agreementsReport(userId, year));
});
