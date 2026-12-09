import { afterEach, describe, expect, it, vi } from 'vitest';
import { draftFromScene, mostlyForeign } from '../lib/table-draft';
import { translateScene } from '../lib/gemini';

const scene = (lines: [string, string][]) => ({ title: 'T', author: 'A', lines: lines.map(([speaker, text]) => ({ speaker, text })) });

describe('scenes in other languages', () => {
  it('tells a foreign scene from a Hebrew one', () => {
    expect(mostlyForeign(draftFromScene(scene([['JOHN', 'Where were you last night? I waited for hours.']])))).toBe(true);
    expect(mostlyForeign(draftFromScene(scene([['MARIE', 'Où étais-tu hier soir ? Je t’ai attendu des heures.']])))).toBe(true);
    expect(mostlyForeign(draftFromScene(scene([['דנה', 'איפה היית אתמול בלילה? חיכיתי לך שעות. OK?']])))).toBe(false);
    expect(mostlyForeign(draftFromScene(scene([['A', 'Hi']])))).toBe(false);
  });

  it('keeps the characters of a scene read from photos, stage directions without a speaker', () => {
    const d = draftFromScene(scene([['JOHN', 'Hi.'], ['', 'She turns away.'], ['MARY', 'Go.'], ['JOHN', 'No.']]));
    expect(d.characters.map((c) => c.name)).toEqual(['JOHN', 'MARY']);
    expect(d.speeches[1].speaker).toBe('');
  });
});

describe('translateScene', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('puts each translation in its place, keeps stage directions without a speaker, and keeps what was skipped', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test');
    vi.stubEnv('GEMINI_MODEL', 'gemini-test');
    const answer = {
      title: 'אהבה',
      author: 'x',
      lines: [
        { i: 2, speaker: 'מרי', text: 'לך.' },
        { i: 0, speaker: 'ג׳ון', text: 'היי.' },
        { i: 1, speaker: 'מישהו', text: 'היא מסתובבת.' },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }), { status: 200 }))
    );
    const out = await translateScene(scene([['JOHN', 'Hi.'], ['', 'She turns away.'], ['MARY', 'Go.'], ['JOHN', 'No.']]));
    expect(out.title).toBe('אהבה');
    expect(out.author).toBe('A');
    expect(out.lines).toEqual([
      { speaker: 'ג׳ון', text: 'היי.' },
      { speaker: '', text: 'היא מסתובבת.' },
      { speaker: 'מרי', text: 'לך.' },
      { speaker: 'JOHN', text: 'No.' },
    ]);
  });
});
