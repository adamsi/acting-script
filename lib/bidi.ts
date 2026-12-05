/** A piece of a line, and whether Word should lay it out right to left. */
export interface BidiPiece {
  text: string;
  rtl: boolean;
}

// A left-to-right stretch: numbers and Latin words, with the spaces and punctuation between them
// ("21", "3.5", "10:30", "21 Grams", "50%"). It starts and ends on a digit or a Latin letter.
const LTR_CHAR = '0-9A-Za-z\\u00C0-\\u024F';
const LTR_RUN = new RegExp(`[${LTR_CHAR}](?:[${LTR_CHAR} .,:/\\-+'&_]*[${LTR_CHAR}%])?%?`, 'g');

/**
 * Splits Hebrew text so numbers and Latin words get runs of their own without the right-to-left
 * flag. A run marked right to left (w:rtl) shows its digits backwards in some viewers ("בן 21"
 * shown as "בן 12"), so only the Hebrew and the punctuation around it are marked.
 */
export function bidiPieces(text: string): BidiPiece[] {
  const out: BidiPiece[] = [];
  let at = 0;
  for (const m of text.matchAll(LTR_RUN)) {
    const i = m.index ?? 0;
    if (i > at) out.push({ text: text.slice(at, i), rtl: true });
    out.push({ text: m[0], rtl: false });
    at = i + m[0].length;
  }
  if (at < text.length || out.length === 0) out.push({ text: text.slice(at), rtl: true });
  return out;
}
