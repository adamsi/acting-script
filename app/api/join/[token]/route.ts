import { json } from '@/lib/auth';
import { join, joinInfo } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';

// The join link is for participants who may have no account: these routes need no sign-in.
// What they can do is limited to the class whose token is in the link.

async function handle(fn: () => Promise<unknown>) {
  try {
    return json(await fn());
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
    console.error(e);
    return json({ error: 'server error' }, 500);
  }
}

export const GET = async (_req: Request, ctx: { params: Promise<{ token: string }> }) => handle(async () => joinInfo((await ctx.params).token));

export const POST = async (req: Request, ctx: { params: Promise<{ token: string }> }) =>
  handle(async () => join((await ctx.params).token, (await req.json().catch(() => ({}))) ?? {}));
