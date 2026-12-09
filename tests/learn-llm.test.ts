import { describe, expect, it } from 'vitest';
import { assemble, numbered, type ScriptLabels } from '../lib/learn-llm';
import { spokenText } from '../lib/text';
import type { RawLine } from '../lib/script/types';

const raw = (lines: string[], look: Partial<RawLine> = {}): RawLine[] => lines.map((text) => ({ text, bold: false, boldPrefix: '', ...look }));
const labels = (characters: [string, string][], lines: string[], title = '', author = ''): ScriptLabels => ({
  title,
  author,
  characters: characters.map(([name, gender]) => ({ name, gender })),
  lines,
});
const speeches = (p: ReturnType<typeof assemble>) => p!.lines.map((l) => `${l.speaker}: ${l.text}`);

describe('speeches built from the model\'s labels', () => {
  it('names on their own line: the text is kept exactly, directions go in brackets, the title is left out', () => {
    const r = raw(['הבית', 'מאת דנה לוי', 'רות', 'הגיע מכתב מהבנק.', 'הם רוצים את הבית.', 'נועה שופכת את הקפה.', 'נועה (בלי להסתובב)', 'כמה?', '2. חוץ. רחוב - בוקר', 'רות', 'הרבה.']);
    const p = assemble(r, labels([['רות', 'female'], ['נועה', 'female']], ['0o', '1o', '2n0', '3s0', '4s0', '5d', '6n1', '7s1', '8d', '9n0', '10s0'], 'הבית', 'דנה לוי'));
    expect(speeches(p)).toEqual(['רות: הגיע מכתב מהבנק. הם רוצים את הבית. (נועה שופכת את הקפה.)', 'נועה: (בלי להסתובב) כמה? (2. חוץ. רחוב - בוקר)', 'רות: הרבה.']);
    expect(p!.title).toBe('הבית');
    expect(p!.author).toBe('דנה לוי');
    expect(p!.characters).toEqual([
      { name: 'רות', gender: 'female', description: '' },
      { name: 'נועה', gender: 'female', description: '' },
    ]);
    // what is in brackets is never said
    expect(spokenText(p!.lines[0].text)).toBe('הגיע מכתב מהבנק. הם רוצים את הבית.');
  });

  it('"NAME: text" and "NAME - text": the name is taken off and every such line is a new speech', () => {
    const r = raw(['רוס: אני מצטער.', 'רוס (לוחש): באמת.', 'רייצ\'ל - לך מפה.', 'ממשיכה לדבר.', '(פאוזה)', 'רוס: לא.']);
    const p = assemble(r, labels([['רוס', 'male'], ['רייצ\'ל', 'female']], ['0s0', '1s0', '2s1', '3s1', '4d', '5s0']));
    expect(speeches(p)).toEqual(['רוס: אני מצטער.', 'רוס: (לוחש) באמת.', 'רייצ\'ל: לך מפה. ממשיכה לדבר. (פאוזה)', 'רוס: לא.']);
  });

  it('the same character spelled a little differently is one character, with the first spelling', () => {
    const r = raw(['ג\'סי: הלו?', 'ג׳סי: אתה שם?', 'מייק: כן.']);
    const p = assemble(r, labels([['ג\'סי', 'male'], ['מייק', 'male']], ['0s0', '1s0', '2s1']));
    expect(p!.characters.map((c) => c.name)).toEqual(['ג\'סי', 'מייק']);
    expect(speeches(p)).toEqual(['ג\'סי: הלו?', 'ג\'סי: אתה שם?', 'מייק: כן.']);
  });

  it('a dash that only opens a speech is dropped; a bold name before the text is taken off', () => {
    const p = assemble(raw(['— שלום.', '— שלום גם לך.']), labels([['אישה', 'female'], ['גבר', 'male']], ['0s0', '1s1']));
    expect(speeches(p)).toEqual(['אישה: שלום.', 'גבר: שלום גם לך.']);
    const bold: RawLine[] = [
      { text: 'דנה מה שלומך?', bold: false, boldPrefix: 'דנה' },
      { text: 'יוסי בסדר.', bold: false, boldPrefix: 'יוסי' },
    ];
    expect(speeches(assemble(bold, labels([['דנה', 'female'], ['יוסי', 'male']], ['0s0', '1s1'])))).toEqual(['דנה: מה שלומך?', 'יוסי: בסדר.']);
  });

  it('copes with sloppy answers: unknown gender words, a missing label, a repeated or impossible one', () => {
    const r = raw(['א: אחת.', 'המשך.', 'ב: שתיים.', 'ג: שלוש.', 'א: ארבע.', 'ב: חמש.', 'ג: שש.', 'א: שבע.', 'ב: שמונה.', 'ג: תשע.', 'סוף.']);
    // line 1 has no label (it continues the speech), line 2 is labelled twice, 99 does not exist
    const p = assemble(r, labels([['א', 'boy'], ['ב', 'female'], ['ג', '']], ['0s0', '2s1', '2d', '3s2', '4s0', '5s1', '6s2', '7s0', '8s1', '9s2', '10d', '99s0', 'nonsense']));
    expect(speeches(p).slice(0, 2)).toEqual(['א: אחת. המשך.', 'ב: שתיים.']);
    expect(p!.lines.at(-1)!.text).toBe('תשע. (סוף.)');
    expect(p!.characters.map((c) => c.gender)).toEqual(['unknown', 'female', 'unknown']);
  });

  it('refuses an answer that skipped much of the script, or found nothing said', () => {
    const r = raw(['א: אחת.', 'ב: שתיים.', 'א: שלוש.', 'ב: ארבע.', 'א: חמש.', 'ב: שש.', 'א: שבע.', 'ב: שמונה.', 'א: תשע.', 'ב: עשר.']);
    expect(assemble(r, labels([['א', 'male'], ['ב', 'male']], ['0s0', '1s1', '2s0']))).toBeNull();
    expect(assemble(r, labels([], r.map((_, i) => `${i}o`)))).toBeNull();
    expect(assemble([], labels([], []))).toBeNull();
  });

  it('never doubles brackets: directions that already have some, or that span lines', () => {
    const r = raw(['דנה: שלום.', '(היא קמה', 'והולכת לדלת)', 'יוסי: לאן?', '(מחייך) מתקרב אליה.', 'דנה: ((בשקט)) הביתה. (קמה (לאט) ויוצאת)']);
    const p = assemble(r, labels([['דנה', 'female'], ['יוסי', 'male']], ['0s0', '1d', '2d', '3s1', '4d', '5s0']));
    expect(speeches(p)).toEqual(['דנה: שלום. (היא קמה והולכת לדלת)', 'יוסי: לאן? (מחייך מתקרב אליה.)', 'דנה: (בשקט) הביתה. (קמה לאט ויוצאת)']);
    for (const l of p!.lines) expect(l.text).not.toMatch(/\(\(|\)\)/);
    expect(spokenText(p!.lines[2].text)).toBe('הביתה.');
    // lines saved before this fix are read correctly too
    expect(spokenText('טוב. ((יוצא מהחדר))')).toBe('טוב.');
    expect(spokenText('רגילה (אחת) ועוד (שתיים).')).toBe('רגילה ועוד .');
  });

  it('shows the model each line with its number and look', () => {
    expect(numbered([{ text: 'דנה', bold: true, boldPrefix: '', centered: true }, { text: 'שלום', bold: false, boldPrefix: '', italic: true }])).toBe('0|BC| דנה\n1|I| שלום');
  });
});
