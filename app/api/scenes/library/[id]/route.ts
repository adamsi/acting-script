import { route } from '@/lib/auth';
import { openScene } from '@/lib/scene-library';

export const maxDuration = 60;

/** The file of one scene, passed on from the library. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  const f = await openScene(id);
  return new Response(f.body, {
    headers: {
      'Content-Type': f.mimeType,
      'Content-Disposition': `attachment; filename="scene"; filename*=UTF-8''${encodeURIComponent(f.fileName)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=300',
    },
  });
});
