import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { bidiPieces } from '../lib/bidi';
import { buildChubbuckDocx } from '../lib/chubbuck';

describe('bidiPieces', () => {
  it('gives numbers and Latin words their own left-to-right pieces', () => {
    expect(bidiPieces('אני בן 21')).toEqual([
      { text: 'אני בן ', rtl: true },
      { text: '21', rtl: false },
    ]);
    expect(bidiPieces('ב-10:30, ראיתי את "21 Grams" עם 50% הנחה!')).toEqual([
      { text: 'ב-', rtl: true },
      { text: '10:30', rtl: false },
      { text: ', ראיתי את "', rtl: true },
      { text: '21 Grams', rtl: false },
      { text: '" עם ', rtl: true },
      { text: '50%', rtl: false },
      { text: ' הנחה!', rtl: true },
    ]);
    expect(bidiPieces('שלום')).toEqual([{ text: 'שלום', rtl: true }]);
    expect(bidiPieces('')).toEqual([{ text: '', rtl: true }]);
  });

  it('keeps the digits out of right-to-left runs in the Chubbuck table', async () => {
    const file = await buildChubbuckDocx({ title: 'סצנה', author: '', lines: [{ speaker: 'דנה', text: 'אני בן 21' }] });
    const xml = await (await JSZip.loadAsync(file)).file('word/document.xml')!.async('string');
    const runOf21 = xml.split('<w:r>').find((r) => r.includes('>21<'))!;
    expect(runOf21).toContain('<w:rtl w:val="false"/>');
    expect(xml).not.toContain('12<');
  });
});

import { visualToLogicalLtrBase } from '../lib/script/bidi';

describe('a Hebrew line laid out in a left-to-right paragraph', () => {
  // "(למדריך) אתה מקבל ?!!" as drawn, left to right: the first bracket and the last marks stay at the edges,
  // unmirrored, and the bracket inside the Hebrew is drawn mirrored
  const drawn = ['', '(', ' ', 'מקבל', ' ', 'אתה', ' ', '(', 'למדריך', '?!!'];
  it('is read with its brackets paired and its marks at the end', () => {
    expect(visualToLogicalLtrBase(drawn, true)!.join('')).toBe('(למדריך) אתה מקבל ?!!');
  });
  it('has nothing to offer for a line without marks at its edges', () => {
    expect(visualToLogicalLtrBase(['שלום', ' ', 'עולם'], true)).toBeNull();
  });
});
