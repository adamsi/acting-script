import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { transcribe } from '@/lib/gemini';

export const maxDuration = 30;

/** About 60 seconds of 16 kHz mono speech: far more than one line. */
const MAX_BASE64 = 2_700_000;

/** What the actor said while rehearsing a line ({ audio: base64 WAV, expected: the line }). */
export const POST = route(async (req) => {
  const body = (await req.json().catch(() => null)) as { audio?: unknown; expected?: unknown } | null;
  const audio = typeof body?.audio === 'string' ? body.audio : '';
  const expected = typeof body?.expected === 'string' ? body.expected.slice(0, 2000) : '';
  if (!audio) return json({ error: 'audio is required' }, 400);
  if (audio.length > MAX_BASE64) throw new HttpError(413, 'too_long', 'The recording is too long.');
  return json({ text: await transcribe(audio, expected) });
});
