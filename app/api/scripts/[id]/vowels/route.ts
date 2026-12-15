import { cached, fingerprint, remember } from '@/lib/ai-cache';
import { json, route } from '@/lib/auth';
import { db } from '@/lib/db';
import { geminiConfigured, geminiJson } from '@/lib/gemini';
import { recordAiUse } from '@/lib/limits';
import { personalInworldKey } from '@/lib/plan';
import { getSettings } from '@/lib/settings';
import { spokenText } from '@/lib/text';
import { applyVowels, readVowels, VOWEL_INSTRUCTIONS, VOWEL_SCHEMA, VOWELS_VERSION, vowelPrompt } from '@/lib/vowels';

export const maxDuration = 60;

type P = { id: string };

/**
 * Adds vowel marks to the lines that are about to get AI recordings, so the voices pronounce them right.
 * Called by the browser just before it creates the recordings. Never fails the recording: anything that
 * goes wrong (switched off, no key, not Hebrew, the model failed) leaves the lines as they are.
 */
export const POST = route<P>(async (req, { id }, userId) => {
  const body = (await req.json().catch(() => ({}))) as { lineIds?: unknown };
  const wanted = new Set(Array.isArray(body.lineIds) ? body.lineIds.filter((x): x is string => typeof x === 'string') : []);
  const skip = (why: string) => json({ updated: 0, skipped: why });

  const settings = await getSettings();
  if (!settings.vowels) return skip('off');
  if (!settings.aiVoices && !(await personalInworldKey(userId))) return skip('ai_off');
  if (!geminiConfigured()) return skip('no_key');

  const sql = await db();
  const [script] = await sql`select id, language from scripts where id = ${id} and user_id = ${userId}`;
  if (!script) return json({ error: 'not found' }, 404);
  if (script.language !== 'he') return skip('not_hebrew');

  const characters = await sql`select id, name, gender from characters where script_id = ${id} order by idx`;
  const nameOf = new Map(characters.map((c) => [c.id as string, c.name as string]));
  const rows = await sql`select id, character_id, text, spoken_text, vowel_src from lines where script_id = ${id} order by idx`;
  const lines = rows.map((r) => ({ id: r.id as string, speaker: nameOf.get(r.character_id as string) ?? '', spoken: spokenText(r.text as string), manual: !!(r.spoken_text as string)?.trim(), done: r.vowel_src as string | null }));

  // only lines being recorded now, with something said, no pronunciation typed by the user, not done already
  const todo = lines.filter((l) => wanted.has(l.id) && l.spoken && !l.manual && l.done !== l.spoken);
  if (!todo.length) return skip('nothing_to_do');

  // The whole scene is the context (who talks to whom); the answer is stored and shared by its fingerprint.
  const scene = lines.filter((l) => l.spoken);
  const prompt = vowelPrompt(characters.map((c) => ({ name: c.name as string, gender: c.gender as string })), scene);
  const key = fingerprint(VOWELS_VERSION, prompt);
  let answer = await cached<{ lines: string[] }>(key);
  if (!answer) {
    try {
      const r = await geminiJson<{ lines: string[] }>({ system: VOWEL_INSTRUCTIONS, user: prompt, schema: VOWEL_SCHEMA, // the model may think a little first, and that counts against this limit: leave room (only what is used is paid)
        maxOutputTokens: 16384, timeoutMs: 45_000, thinking: 'low', purpose: 'vowels' });
      answer = r.data;
      await recordAiUse(userId, 'vowels', r.usage.inputTokens + r.usage.outputTokens + r.usage.thinkingTokens);
      await remember(key, answer);
    } catch (e) {
      console.error('vowels failed', e);
      return skip('ai_failed');
    }
  }

  const marks = readVowels(answer, scene.length);
  const at = new Map(scene.map((l, i) => [l.id, i]));
  const updates = todo.map((l) => [l.id, applyVowels(l.spoken, marks.get(at.get(l.id)!) ?? []), l.spoken]);
  // vowel_src remembers which text the marks belong to: a line edited later goes back to plain text by itself
  await sql`
    update lines set vowel_text = v.vowel_text, vowel_src = v.vowel_src
    from (values ${sql(updates as never)}) as v(id, vowel_text, vowel_src)
    where lines.id = v.id::uuid and lines.script_id = ${id}`;
  return json({ updated: updates.filter(([, v, s]) => v !== s).length });
});
