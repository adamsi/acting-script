import { route } from '@/lib/auth';
import { entryPhoto } from '@/lib/class-photo';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

/** A participant's or a teacher's photo. Admins only. */
export const GET = route<{ entryId: string }>(async (_req, { entryId }, userId) => {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  const photo = await entryPhoto(entryId);
  if (!photo) throw new HttpError(404, 'not_found', 'No photo.');
  return new Response(new Uint8Array(photo.data), { headers: { 'Content-Type': photo.mime, 'Cache-Control': 'private, max-age=31536000, immutable' } });
});
