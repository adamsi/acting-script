import { route } from '@/lib/auth';
import { getScriptLimits } from '@/lib/plan';
import { buildSceneDocx, sceneHeading } from '@/lib/scene-doc';
import { cleanWorksheet } from '@/lib/worksheets';

/** Returns the scene sent by the browser as a Word file in the Chubbuck Israel layout. Nothing is stored. */
export const POST = route(async (req, _params, userId) => {
  const body = await req.json();
  const scene = { ...cleanWorksheet(body, await getScriptLimits(userId)), kind: String(body.kind ?? '').trim().slice(0, 60) };
  const name = `${sceneHeading(scene.kind, scene.title).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)}.docx`;
  return new Response(new Uint8Array(await buildSceneDocx(scene)), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="scene.docx"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'private, no-store',
    },
  });
});
