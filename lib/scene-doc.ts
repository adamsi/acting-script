import { AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import type { ChubbuckInput } from './chubbuck';
import { bidiPieces } from './bidi';
import { CHUBBUCK_LOGO_JPEG } from './chubbuck-logo';

export interface SceneDocInput extends ChubbuckInput {
  /** what kind of scene it is, before the title: "דיאלוג זוג", "מונולוג"... ('' for none) */
  kind: string;
}

const FONT = 'Tahoma';
const PINK = 'E0245E';
// A4 portrait, in twentieths of a point. The scene is a narrow column in the middle of the page.
const PAGE_W = 11906;
const PAGE_H = 16838;
const SIDE = 1300;
const COLUMN_INDENT = 1900;
/** Printed at the bottom of every page, 10pt. */
const USAGE_NOTICE = 'לשימוש בשיעורי משחק בלבד. אסור להעלות הטקסט המתורגם או צילום שלו מהשיעור לרשת.';

/** The text as runs: Hebrew right to left, numbers and Latin words left to right (see bidiPieces). */
const run = (text: string, opts: { bold?: boolean; size?: number; underline?: boolean; color?: string } = {}) =>
  bidiPieces(text).map((b) => new TextRun({ text: b.text, font: FONT, rightToLeft: b.rtl, size: opts.size ?? 21, bold: opts.bold, color: opts.color, underline: opts.underline ? {} : undefined }));

/** The heading of the example: `דיאלוג זוג - מתוך: "21 Grams"`. */
export function sceneHeading(kind: string, title: string): string {
  const name = title.trim();
  const quoted = name ? `"${name.replace(/^["״“”]+|["״“”]+$/g, '')}"` : '';
  return [kind.trim(), quoted && `מתוך: ${quoted}`].filter(Boolean).join(' - ') || 'סצנה';
}

/**
 * A scene in the Chubbuck Israel layout (.docx): the logo at the top of every page, an underlined
 * heading, each speaker's name in bold above a justified speech in a narrow column, stage directions
 * (lines without a speaker) centred, and the usage notice and, under it, the contact line at the bottom of every page.
 */
export async function buildSceneDocx(input: SceneDocInput): Promise<Buffer> {
  const column = { left: COLUMN_INDENT, right: COLUMN_INDENT };
  const body: Paragraph[] = [];
  for (const l of input.lines) {
    const parts = l.text.split(/\n+/).map((t) => t.trim()).filter(Boolean);
    if (!l.speaker) {
      // a stage direction between the speeches
      parts.forEach((t, i) => body.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { after: i === parts.length - 1 ? 260 : 0, line: 264 }, children: [...run(t)] })));
      continue;
    }
    body.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, keepNext: true, indent: column, spacing: { after: 20, line: 264 }, children: [...run(l.speaker, { bold: true })] }));
    parts.forEach((t, i) =>
      body.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.BOTH, indent: column, spacing: { after: i === parts.length - 1 ? 260 : 0, line: 264 }, children: [...run(t)] }))
    );
  }

  const doc = new Document({
    creator: 'Chubbuck Israel',
    title: input.title,
    styles: { default: { document: { run: { font: FONT, size: 21, rightToLeft: true } } } },
    sections: [
      {
        properties: {
          page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: 2500, bottom: 1500, left: SIDE, right: SIDE, header: 500, footer: 500 } },
        },
        headers: {
          default: new Header({
            children: [
              // right-to-left paragraph: "start" is the right edge of the page
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.START,
                children: [new ImageRun({ type: 'jpg', data: Buffer.from(CHUBBUCK_LOGO_JPEG, 'base64'), transformation: { width: 116, height: 80 } })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'A6A6A6', space: 6 } },
                spacing: { after: 40 },
                children: [...run(USAGE_NOTICE, { size: 20 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: 'Chubbuck Israel :פייסבוק | chubbuck.Israel@gmail.com', font: 'Arial', size: 18, color: PINK })],
              }),
            ],
          }),
        },
        children: [
          // A title in Latin letters ("21 Grams") keeps its own word order inside the Hebrew heading.
          new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [...run(sceneHeading(input.kind, input.title).replace(/"([^"]*[A-Za-z][^"]*)"/, '"\u200E$1\u200E"'), { bold: true, underline: true, size: 24 })] }),
          new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { after: 360 }, children: [...run(input.author, { size: 22 })] }),
          ...body,
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
