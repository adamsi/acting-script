import { HttpError } from './errors';
import { db } from './db';
import { audioHash, isCurrentAiRecording, ownAudioHash } from './inworld';
import { assertWordCount, type ScriptLimits } from './limits';
import { MAX_ACTION, spokenText } from './text';
import { PLAY_MODES, type Character, type Draft, type Line, type Script, type ScriptSummary } from './types';

export function spokenOf(line: { text: string; spoken_text: string; vowel_text?: string | null; vowel_src?: string | null }): string {
  // 1. what the user typed in the pronunciation box; 2. the text with vowel marks, while it still matches
  // the line (an edited line drops it by itself); 3. the line without its stage directions
  const manual = (line.spoken_text || '').trim();
  if (manual) return manual;
  const plainSpoken = spokenText(line.text);
  return line.vowel_text && line.vowel_src === plainSpoken ? line.vowel_text : plainSpoken;
}

export async function listScripts(userId: string): Promise<ScriptSummary[]> {
  const sql = await db();
  const rows = await sql`
    select s.id, s.title, s.author, c.name as my_name,
           (select count(*)::int from lines l where l.script_id = s.id) as line_count
    from scripts s left join characters c on c.id = s.my_character_id
    where s.user_id = ${userId}
    order by s.updated_at desc`;
  return rows as unknown as ScriptSummary[];
}

export async function getScript(userId: string, id: string): Promise<Script | null> {
  const sql = await db();
  const [s] = await sql`
    select id, title, author, language, my_character_id, recording_mode, play_mode, last_line_idx, original_name
    from scripts where id = ${id} and user_id = ${userId}`;
  if (!s) return null;
  const characters = (await sql`
    select id, name, gender, description, voice_id from characters
    where script_id = ${id} order by idx`) as unknown as Character[];
  const voiceOf = new Map(characters.map((c) => [c.id, c.voice_id]));
  const rows = await sql`
    select id, idx, character_id, text, spoken_text, action, vowel_text, vowel_src, audio is not null as has_audio,
           audio_hash, audio_timings, audio_source
    from lines where script_id = ${id} order by idx`;
  const lines: Line[] = rows.map((r) => {
    // A recording is up to date when it was made from the current text (and, for AI, the current voice).
    const own = r.audio_source === 'own';
    const spoken = spokenOf(r as never);
    const voice = voiceOf.get(r.character_id) || '';
    const fresh = r.has_audio && (own ? r.audio_hash === ownAudioHash(spoken) : isCurrentAiRecording(r.audio_hash, spoken, voice));
    // The hash names the stored recording (it is the browser's cache key); without one, the recording that would be made.
    const hash = fresh ? r.audio_hash : own ? ownAudioHash(spoken) : audioHash(spoken, voice);
    return {
      id: r.id,
      idx: r.idx,
      character_id: r.character_id,
      text: r.text,
      spoken_text: r.spoken_text,
      // an action belongs to the actor's own lines only
      action: r.character_id === s.my_character_id ? r.action : '',
      has_audio: r.has_audio,
      fresh,
      source: r.has_audio ? (own ? 'own' : 'ai') : null,
      hash,
      timings: r.audio_timings,
    };
  });
  return { ...(s as unknown as Script), characters, lines };
}

export interface Upload {
  data: Buffer;
  name: string;
  mime: string;
}

/**
 * Creates (id = null) or updates one of the user's scripts from an editor draft.
 * Existing recordings are kept. Creating also counts toward the user's monthly limit.
 */
export async function saveScript(
  userId: string,
  id: string | null,
  d: Draft,
  limits: ScriptLimits,
  file?: Upload
): Promise<string> {
  if (!d.characters.length) throw new Error('A script needs at least one character');
  // Edited text is recorded and analyzed too, so the same size limit applies to it.
  assertWordCount(d.lines.map((l) => `${l.text} ${l.spoken_text || ''}`).join(' '), limits);
  const sql = await db();
  return await sql.begin(async (tx) => {
    let scriptId = id;
    if (!scriptId) {
      const [row] = await tx`
        insert into scripts (user_id, title, author, language, original_file, original_name, original_mime)
        values (${userId}, ${d.title}, ${d.author}, ${d.language}, ${file?.data ?? null},
                ${file?.name ?? null}, ${file?.mime ?? null})
        returning id`;
      scriptId = row.id as string;
      await tx`insert into usage_events (user_id, kind) values (${userId}, 'create')`;
    } else {
      const res = await tx`
        update scripts set title = ${d.title}, author = ${d.author}, language = ${d.language},
               updated_at = now() where id = ${scriptId} and user_id = ${userId}`;
      if (!res.count) throw new HttpError(404, 'not_found', 'Script not found');
    }

    const existingChars = new Set(
      (await tx`select id from characters where script_id = ${scriptId}`).map((r) => r.id as string)
    );
    const charId = new Map<string, string>();
    for (const [idx, c] of d.characters.entries()) {
      if (c.id && existingChars.has(c.id)) {
        await tx`update characters set idx = ${idx}, name = ${c.name}, gender = ${c.gender},
                 description = ${c.description}, voice_id = ${c.voice_id} where id = ${c.id}`;
        existingChars.delete(c.id);
        charId.set(c.key, c.id);
      } else {
        const [row] = await tx`
          insert into characters (script_id, idx, name, gender, description, voice_id)
          values (${scriptId}, ${idx}, ${c.name}, ${c.gender}, ${c.description}, ${c.voice_id})
          returning id`;
        charId.set(c.key, row.id as string);
      }
    }

    const existingLines = new Set(
      (await tx`select id from lines where script_id = ${scriptId}`).map((r) => r.id as string)
    );
    const fresh: Record<string, unknown>[] = [];
    const changed: string[][] = [];
    for (const [idx, l] of d.lines.entries()) {
      const character_id = charId.get(l.speaker);
      if (!character_id) throw new Error(`Line ${idx + 1} has an unknown speaker`);
      const action = l.speaker === d.my ? (l.action || '').replace(/\s+/g, ' ').trim().slice(0, MAX_ACTION) : '';
      if (l.id && existingLines.has(l.id)) {
        changed.push([l.id, String(idx), character_id, l.text, l.spoken_text || '', action]);
        existingLines.delete(l.id);
      } else {
        fresh.push({ script_id: scriptId, idx, character_id, text: l.text, spoken_text: l.spoken_text || '', action });
      }
    }
    // All the existing lines in one statement: one round trip to the database instead of one per line.
    if (changed.length)
      await tx`
        update lines set idx = v.idx::int, character_id = v.character_id::uuid, text = v.text,
               spoken_text = v.spoken_text, action = v.action
        from (values ${tx(changed as never)}) as v(id, idx, character_id, text, spoken_text, action)
        where lines.id = v.id::uuid and lines.script_id = ${scriptId}`;
    if (fresh.length) await tx`insert into lines ${tx(fresh as never[])}`;
    if (existingLines.size) await tx`delete from lines where id in ${tx([...existingLines])}`;
    if (existingChars.size) await tx`delete from characters where id in ${tx([...existingChars])}`;

    await tx`update scripts set my_character_id = ${charId.get(d.my) ?? null} where id = ${scriptId}`;
    if (d.recording_mode === 'ai' || d.recording_mode === 'own')
      await tx`update scripts set recording_mode = ${d.recording_mode} where id = ${scriptId}`;
    if (d.play_mode && PLAY_MODES.includes(d.play_mode))
      await tx`update scripts set play_mode = ${d.play_mode} where id = ${scriptId}`;
    return scriptId;
  });
}
