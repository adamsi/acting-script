import { describe, expect, it } from 'vitest';
import { matchLine, sameWord, words } from '../lib/listen';

describe('listening to the actor', () => {
  it('compares words without vowel marks or punctuation', () => {
    expect(words('אַתָּה לֹא מֵבִין, לייזר.')).toEqual(['אתה', 'לא', 'מבין', 'לייזר']);
    expect(sameWord('ואז', 'אז')).toBe(true); // a joined prefix letter
    expect(sameWord('התבייישתי', 'התביישתי')).toBe(true); // one letter off in a long word
    expect(sameWord('לא', 'לו')).toBe(false);
  });

  it('the line is said when most words are heard up to its end', () => {
    const line = 'אתה לא מבין לייזר. איזו רכות...';
    expect(matchLine(line, 'אתה לא מבין לייזר איזו רכות').done).toBe(true);
    expect(matchLine(line, 'אתה לא מבין איזו רכות').done).toBe(true); // a word skipped
    const half = matchLine(line, 'אתה לא מבין');
    expect(half.done).toBe(false);
    expect(half.reached).toBe(3);
    expect(matchLine(line, '').done).toBe(false);
  });

  it('a short line must be said whole', () => {
    expect(matchLine('חיבקה אותי', 'חיבקה').done).toBe(false);
    expect(matchLine('חיבקה אותי', 'היא חיבקה אותי').done).toBe(true);
  });
});
