import { json, route } from '@/lib/auth';
import { db } from '@/lib/db';
import { HttpError } from '@/lib/errors';
import { aiHashes, audioHash, isCurrentAiRecording, ownAudioHash, synthesize } from '@/lib/inworld';
import { recordTts } from '@/lib/usage';
import { personalInworldKey } from '@/lib/plan';
import { assertAiVoices } from '@/lib/settings';
import { spokenOf } from '@/lib/store';

export const maxDuration = 60;

type P = { id: string };

/** A recording the user makes of one line: a few megabytes are plenty for a speech. */
const MAX_OWN_BYTES = 4 * 1024 * 1024;

async function loadLine(id: string, userId: string) {
  const sql = await db();
  const [line] = await sql`
    select l.text, l.spoken_text, l.vowel_text, l.vowel_src, l.audio_hash, l.audio is not null as has_audio,
           l.audio_timings, l.audio_source, c.voice_id
    from lines l join characters c on c.id = l.character_id
    join scripts s on s.id = l.script_id
    where l.id = ${id} and s.user_id = ${userId}`;
  return { sql, line };
}

/** Creates the AI recording for one line (or re-creates it with { force: true }). */
export const POST = route<P>(async (req, { id }, userId) => {
  const { force } = await req.json().catch(() => ({ force: false }));
  const { sql, line } = await loadLine(id, userId);
  if (!line) return json({ error: 'not found' }, 404);
  const spoken = spokenOf(line as never);
  const hash = audioHash(spoken, line.voice_id);
  if (!spoken) {
    // Nothing is said in this line (only a stage direction).
    await sql`update lines set audio = null, audio_timings = null, audio_hash = null, audio_mime = null, audio_source = null where id = ${id}`;
    return json({ has_audio: false, fresh: false, source: null, hash, timings: null });
  }
  const apiKey = await personalInworldKey(userId);
  await assertAiVoices(apiKey);
  if (!line.voice_id) return json({ error: 'This character has no voice selected' }, 400);
  if (!force && line.has_audio && line.audio_source !== 'own' && isCurrentAiRecording(line.audio_hash, spoken, line.voice_id))
    return json({ has_audio: true, fresh: true, source: 'ai', hash: line.audio_hash, timings: line.audio_timings });
  // The same text in the same voice was already recorded for someone (another student with the same scene,
  // or this user before): the recording is copied, not paid for again. Only AI recordings are shared, never
  // a user's own voice. "Record again" (force) always makes a new one.
  if (!force) {
    const [same] = await sql`
      select audio, audio_timings, audio_hash from lines
      where audio_source = 'ai' and audio_hash in ${sql(aiHashes(spoken, line.voice_id))} and audio is not null
      limit 1`;
    if (same) {
      await sql`update lines set audio = ${same.audio}, audio_timings = ${same.audio_timings ? sql.json(same.audio_timings) : null}, audio_hash = ${same.audio_hash},
                audio_mime = 'audio/mpeg', audio_source = 'ai' where id = ${id}`;
      return json({ has_audio: true, fresh: true, source: 'ai', hash: same.audio_hash, timings: same.audio_timings, shared: true });
    }
  }
  const { audio, timings, characters } = await synthesize(spoken, line.voice_id, apiKey);
  await recordTts(userId, 'tts', characters, !!apiKey);
  await sql`update lines set audio = ${audio}, audio_timings = ${sql.json(timings)}, audio_hash = ${hash},
            audio_mime = 'audio/mpeg', audio_source = 'ai' where id = ${id}`;
  return json({ has_audio: true, fresh: true, source: 'ai', hash, timings });
});

/** Stores a recording the user made of this line with their own voice (multipart: file, timings). */
export const PUT = route<P>(async (req, { id }, userId) => {
  const { sql, line } = await loadLine(id, userId);
  if (!line) return json({ error: 'not found' }, 404);
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return json({ error: 'file is required' }, 400);
  if (file.size > MAX_OWN_BYTES) throw new HttpError(413, 'file_too_large', 'The recording is too long.');
  // recorded in the app, or an audio file the user uploaded (phones do not always name the type)
  const byName: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm' };
  const alias: Record<string, string> = { 'audio/mp3': 'audio/mpeg', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav', 'audio/x-aac': 'audio/aac', 'audio/opus': 'audio/ogg', 'video/mp4': 'audio/mp4', 'video/webm': 'audio/webm' };
  let mime = (file.type || '').split(';')[0].toLowerCase();
  mime = alias[mime] ?? mime;
  if (!mime || mime === 'application/octet-stream') mime = byName[file.name.toLowerCase().split('.').pop() ?? ''] ?? '';
  if (!/^audio\/(webm|mp4|mpeg|ogg|wav|aac)$/.test(mime)) throw new HttpError(415, 'bad_audio', 'This is not an audio file the app can play.');

  let timings: number[][] | null = null;
  try {
    const parsed = JSON.parse(String(form.get('timings') ?? 'null'));
    if (Array.isArray(parsed) && parsed.length <= 5000 && parsed.every((t) => Array.isArray(t) && t.length === 2 && t.every((n) => typeof n === 'number' && isFinite(n))))
      timings = parsed;
  } catch {}

  const hash = ownAudioHash(spokenOf(line as never));
  await sql`update lines set audio = ${Buffer.from(await file.arrayBuffer())}, audio_timings = ${timings ? sql.json(timings) : null},
            audio_hash = ${hash}, audio_mime = ${mime}, audio_source = 'own' where id = ${id}`;
  return json({ has_audio: true, fresh: true, source: 'own', hash, timings });
});

export const GET = route<P>(async (req, { id }, userId) => {
  const sql = await db();
  const [row] = await sql`
    select l.audio, l.audio_mime from lines l join scripts s on s.id = l.script_id
    where l.id = ${id} and s.user_id = ${userId}`;
  if (!row?.audio) return json({ error: 'not found' }, 404);
  return new Response(new Uint8Array(row.audio), {
    headers: {
      'Content-Type': row.audio_mime || 'audio/mpeg',
      // ?h=<hash> names one exact recording (a new recording has a new hash), so it can be kept by the browser.
      'Cache-Control': new URL(req.url).searchParams.get('h') ? 'private, max-age=31536000, immutable' : 'private, no-store',
    },
  });
});
