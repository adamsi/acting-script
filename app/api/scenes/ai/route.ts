import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { readSceneFromFiles, translateScene } from '@/lib/gemini';
import { assertCanUseSceneAi, recordSceneAi } from '@/lib/limits';
import { getScriptLimits } from '@/lib/plan';
import { cleanWorksheet } from '@/lib/worksheets';

export const maxDuration = 300;

const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
/** At most this many pictures (pages) in one request, and this many base64 characters in all. */
const MAX_FILES = 8;
const MAX_BASE64 = 4_200_000;

/**
 * AI help for formatting a scene. Nothing is stored.
 * read: photos of the pages, or a scanned PDF, become the scene's text.
 * translate: a scene in another language becomes Hebrew, speech by speech.
 */
export const POST = route(async (req, _params, userId) => {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.action === 'read') {
    const files = (Array.isArray(body.files) ? body.files : []) as { mimeType?: unknown; data?: unknown }[];
    const clean = files
      .filter((f) => typeof f?.mimeType === 'string' && MIMES.includes(f.mimeType) && typeof f.data === 'string' && /^[A-Za-z0-9+/=]+$/.test(f.data))
      .map((f) => ({ mimeType: f.mimeType as string, data: f.data as string }));
    if (!clean.length || clean.length !== files.length) throw new HttpError(400, 'bad_file', 'Send pictures (JPEG, PNG) or a PDF.');
    if (clean.length > MAX_FILES) throw new HttpError(400, 'too_many_pages', `Up to ${MAX_FILES} pictures at a time.`);
    if (clean.reduce((n, f) => n + f.data.length, 0) > MAX_BASE64) throw new HttpError(413, 'file_too_large', 'The files are too large.');
    await assertCanUseSceneAi(userId);
    const scene = await readSceneFromFiles(clean);
    if (!scene.lines.length) throw new HttpError(422, 'no_text', 'No script text was found in the pictures.');
    await recordSceneAi(userId);
    return json(scene);
  }
  if (body?.action === 'translate') {
    const scene = cleanWorksheet(body, await getScriptLimits(userId));
    await assertCanUseSceneAi(userId);
    const out = await translateScene(scene);
    await recordSceneAi(userId);
    return json(out);
  }
  throw new HttpError(400, 'bad_action', 'Unknown action.');
});
