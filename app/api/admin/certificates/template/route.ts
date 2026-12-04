import { route } from '@/lib/auth';
import { CERTIFICATE_TEMPLATE_DOCX } from '@/lib/certificate-template';
import { HttpError } from '@/lib/errors';
import { isAdmin } from '@/lib/plan';

/** The certificate template, for the admin page that fills it in. Admins only. */
export const GET = route(async (_req, _params, userId) => {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  return new Response(new Uint8Array(Buffer.from(CERTIFICATE_TEMPLATE_DOCX, 'base64')), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Cache-Control': 'private, no-store' },
  });
});
