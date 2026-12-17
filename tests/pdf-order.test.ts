import { describe, expect, it } from 'vitest';
import { chooseOrder, joinVisual, writtenOrder, type Item } from '../lib/script/pdf';

const piece = (str: string, x: number): Item => ({ str, x, y: 100, w: str.length * 5, h: 10, font: 'f' });
/** pieces side by side, left to right, with no gap between them */
const row = (strs: string[]) => { let x = 100; return strs.map((s) => { const p = piece(s, x); x += p.w; return p; }); };

// "מה? (מבין) אה, די מצחיק." as a browser writes it: the phrases left to right, as they are drawn
const drawnLine = row(['אה, די מצחיק.', ' ', '(', 'מבין', ')', ' ', 'מה?']);
// the same line written in reading order (right to left on the page)
// written in reading order: from the right, and each bracket as the character it is
const readLine = [...drawnLine].reverse().map((p) => ({ ...p, str: p.str === '(' ? ')' : p.str === ')' ? '(' : p.str }));
// a Hebrew sentence in a left-to-right paragraph: written in reading order, its full stop on the right
const ltrLine = row(['בוקר טוב, התקשרתי אליך', '.']);

describe('PDF reading order', () => {
  it('tells pieces stored as drawn from pieces stored in reading order', () => {
    expect(writtenOrder(drawnLine)).toBe('drawn');
    expect(writtenOrder(readLine)).toBe('read');
    expect(writtenOrder(ltrLine)).toBe('ltr');
    expect(writtenOrder([piece('רק חלק אחד', 100)])).toBeNull();
    expect(writtenOrder([piece('hello', 10), piece('world', 60)])).toBeNull();
  });

  it('a document whose Hebrew lines are stored as drawn is read from where they are drawn', () => {
    const doc = [drawnLine, drawnLine, drawnLine];
    expect(chooseOrder(doc, true)).toBe('visual');
    expect(joinVisual(drawnLine, true)).toBe('מה? (מבין) אה, די מצחיק.');
  });

  it('a document stored in reading order is not turned around', () => {
    expect(chooseOrder([readLine, readLine, readLine], false)).toBe('stream');
    expect(chooseOrder([ltrLine, ltrLine, ltrLine, ltrLine], true)).toBe('stream');
  });
});
