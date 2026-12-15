import { describe, expect, it } from 'vitest';
import { fingerprint } from '../lib/ai-cache';
import { spokenOf } from '../lib/store';
import { applyVowels, readVowels, stripNiqqud, vowelPrompt } from '../lib/vowels';

describe('vowel marks from the model', () => {
  it('keeps only marks that add vowels to the very same word', () => {
    const m = readVowels(
      {
        lines: [
          '0|אותך=אוֹתָךְ|לך=לָךְ',
          '1|ספר=סַפֵּר|ספר=סוֹפֵר', // a second, different answer for the same word is ignored when applied
          '2|אמרת=אמרתי', // a letter added: refused
          '2|שלום=שָׁלוֹם עולם', // a word added: refused
          '3|אוֹתָךְ=אוֹתָךְ', // already marked: refused
          '4|hello=hello', // not Hebrew: refused
          '99|לך=לָךְ', // no such line
          'nonsense',
        ],
      },
      5
    );
    expect(m.get(0)).toEqual([
      ['אותך', 'אוֹתָךְ'],
      ['לך', 'לָךְ'],
    ]);
    expect(m.get(1)?.[0]).toEqual(['ספר', 'סַפֵּר']);
    expect(m.has(2)).toBe(false);
    expect(m.has(3)).toBe(false);
    expect(m.has(4)).toBe(false);
    expect(m.size).toBe(2);
  });

  it('puts the marks in place and keeps punctuation and spacing', () => {
    const spoken = 'אני אוהב אותך, תודה לך על מה שאמרת!  לך.';
    const out = applyVowels(spoken, [
      ['אותך', 'אוֹתָךְ'],
      ['לך', 'לָךְ'],
      ['שאמרת', 'שֶׁאָמַרְתְּ'],
    ]);
    expect(out).toBe('אני אוהב אוֹתָךְ, תודה לָךְ על מה שֶׁאָמַרְתְּ!  לָךְ.');
    // nothing but vowels was added
    expect(stripNiqqud(out)).toBe(spoken);
    expect(applyVowels(spoken, [])).toBe(spoken);
  });

  it('the spoken text: typed pronunciation first, then vowel marks while they still fit the line, else the plain line', () => {
    const line = { text: 'תודה לך. (יוצא)', spoken_text: '', vowel_text: 'תודה לָךְ.', vowel_src: 'תודה לך.' };
    expect(spokenOf(line)).toBe('תודה לָךְ.');
    // the line was edited since: the marks no longer apply
    expect(spokenOf({ ...line, text: 'תודה רבה לך.' })).toBe('תודה רבה לך.');
    // the user's own pronunciation always wins
    expect(spokenOf({ ...line, spoken_text: 'תּוֹדָה' })).toBe('תּוֹדָה');
    expect(spokenOf({ text: 'שלום', spoken_text: '' })).toBe('שלום');
  });

  it('the scene the model sees, and its fingerprint', () => {
    const p = vowelPrompt([{ name: 'דנה', gender: 'female' }, { name: 'יוסי', gender: 'x' }], [{ speaker: 'דנה', spoken: 'שלום' }]);
    expect(p).toBe('Characters:\n- דנה: female\n- יוסי: unknown\n\nScene:\n0|דנה| שלום');
    expect(fingerprint('v1', p)).toBe(fingerprint('v1', p));
    expect(fingerprint('v1', p)).not.toBe(fingerprint('v2', p));
    expect(fingerprint('v1', p)).toMatch(/^[0-9a-f]{64}$/);
  });
});
