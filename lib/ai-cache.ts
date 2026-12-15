import { createHash } from 'crypto';
import { db } from './db';

/*
 * Answers from the language model, kept so the same question is never paid for twice.
 *
 * The key is a one-way fingerprint (SHA-256) of everything the question depends on, including a version
 * that is raised whenever the instructions change. Only the answer is stored: line labels or vowel
 * marks, never the script itself, and a script cannot be recovered from its fingerprint. The answer is
 * shared by every user who sends the same script: in either tool, the second upload costs nothing.
 */

export const fingerprint = (...parts: string[]) => createHash('sha256').update(parts.join('\u0000')).digest('hex');

export async function cached<T>(key: string): Promise<T | null> {
  try {
    const sql = await db();
    const [row] = await sql`select value from ai_cache where key = ${key}`;
    return (row?.value as T) ?? null;
  } catch (e) {
    console.error('ai cache read failed', e);
    return null;
  }
}

export async function remember(key: string, value: unknown) {
  try {
    const sql = await db();
    await sql`insert into ai_cache (key, value) values (${key}, ${sql.json(value as never)}) on conflict (key) do nothing`;
  } catch (e) {
    // a lost cache entry only means the next identical request is not free
    console.error('ai cache write failed', e);
  }
}
