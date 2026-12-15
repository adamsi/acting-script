import { cached, fingerprint, remember } from '@/lib/ai-cache';
import { json, route } from '@/lib/auth';
import { HttpError } from '@/lib/errors';
import { geminiJson } from '@/lib/gemini';
import { assemble, LABEL_INSTRUCTIONS, LABEL_SCHEMA, MAX_LLM_LINES, numbered, PARSE_VERSION, type ScriptLabels } from '@/lib/learn-llm';
import { assertCanParse, assertWordCount, recordParse } from '@/lib/limits';
import { getScriptLimits } from '@/lib/plan';
import type { RawLine } from '@/lib/script/types';

export const maxDuration = 60;

/**
 * Splits a script into speeches with the language model. The browser sends the lines it read from the
 * file; the model labels each line and the speeches are built from the original text. Any failure is
 * an error status: the browser then uses the code-only parser instead, so the user is never stuck.
 */
export const POST = route(async (req, _params, userId) => {
  const body = (await req.json().catch(() => null)) as { lines?: unknown } | null;
  const raw: RawLine[] = (Array.isArray(body?.lines) ? body.lines : [])
    .slice(0, MAX_LLM_LINES + 1)
    .map((l: Partial<RawLine>) => ({
      text: typeof l?.text === 'string' ? l.text.slice(0, 4000) : '',
      bold: l?.bold === true,
      boldPrefix: typeof l?.boldPrefix === 'string' ? l.boldPrefix.slice(0, 100) : '',
      italic: l?.italic === true,
      centered: typeof l?.centered === 'boolean' ? l.centered : undefined,
      font: typeof l?.font === 'string' ? l.font.slice(0, 40) : undefined,
    }))
    .filter((l: RawLine) => l.text.trim());
  if (raw.length < 2) throw new HttpError(400, 'bad_file', 'No text was found.');
  if (raw.length > MAX_LLM_LINES) throw new HttpError(413, 'script_too_long', 'The script is too long.');
  assertWordCount(raw.map((l) => l.text).join(' '), await getScriptLimits(userId));
  // The same script (same lines, same look) was split before, by anyone, in either tool: reuse the labels.
  const key = fingerprint(PARSE_VERSION, numbered(raw));
  const known = await cached<ScriptLabels>(key);
  if (known) {
    const parsed = assemble(raw, known);
    if (parsed) return json(parsed);
  }
  await assertCanParse(userId);

  const { data, usage } = await geminiJson<ScriptLabels>({
    system: LABEL_INSTRUCTIONS,
    user: numbered(raw),
    schema: LABEL_SCHEMA,
    // a label is a few tokens; this leaves a wide margin
    maxOutputTokens: Math.min(32768, 2000 + raw.length * 24),
    timeoutMs: 50_000,
    thinking: 'off',
    purpose: 'parse',
  });
  await recordParse(userId, usage.inputTokens + usage.outputTokens + usage.thinkingTokens);
  const parsed = assemble(raw, data);
  if (!parsed) throw new HttpError(422, 'unrecognized', 'The answer could not be used.');
  await remember(key, data);
  return json(parsed);
});
