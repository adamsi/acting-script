import fontkit from '@pdf-lib/fontkit';
import JSZip from 'jszip';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import { certificateLines, type CertificateExtras, type CertificateInput } from './certificate';

/*
 * The certificate as a PDF, laid out as the Word file shows it (A4 landscape, the white version): the paper with
 * its corner lines, the studio's logo from the template, the lines in Arimo, the signature over the printed name.
 * Runs in the browser (the admin page) and in Node (tests).
 */

const W = 841.89;
const H = 595.28;
const INK = rgb(0.15, 0.15, 0.15);
const GREY = rgb(0.5, 0.5, 0.5);
const MAX_WIDTH = 760;

const HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
const LATIN = /[A-Za-z0-9\u00C0-\u024F]/;
const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<' };

/**
 * A right-to-left line in the order its letters are drawn, left to right. Hebrew is reversed; a stretch of Latin
 * letters and digits (with the spaces and signs between them, as in "West Hollywood, LA") keeps its own order.
 * The lines of a certificate need no more of the Unicode bidirectional algorithm than that.
 */
export function visualOrder(line: string): string {
  const parts: { ltr: boolean; text: string }[] = [];
  let i = 0;
  while (i < line.length) {
    if (LATIN.test(line[i])) {
      let j = i;
      let last = i;
      while (j < line.length && !HEBREW.test(line[j])) {
        if (LATIN.test(line[j])) last = j;
        j++;
      }
      parts.push({ ltr: true, text: line.slice(i, last + 1) });
      i = last + 1;
    } else {
      let j = i;
      while (j < line.length && !LATIN.test(line[j])) j++;
      parts.push({ ltr: false, text: line.slice(i, j) });
      i = j;
    }
  }
  return parts
    .reverse()
    .map((p) => (p.ltr ? p.text : [...p.text].reverse().map((c) => MIRROR[c] ?? c).join('')))
    .join('');
}

/**
 * pdf-lib lays text out with fontkit, which turns a line whose script is Hebrew around as a whole (digits and
 * Latin words too). So a line with Hebrew is handed over reversed, and comes out in the drawing order above.
 */
const forFontkit = (drawn: string) => (HEBREW.test(drawn) ? [...drawn].reverse().join('') : drawn);

export async function buildCertificatePdf(template: ArrayBuffer | Uint8Array, input: CertificateInput, extras: CertificateExtras): Promise<Uint8Array> {
  if (!extras.regular || !extras.bold) throw new Error('The certificate PDF needs the Arimo fonts.');
  const lines = certificateLines(input);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(lines.certify);
  const regular = await pdf.embedFont(extras.regular, { subset: true });
  const bold = await pdf.embedFont(extras.bold, { subset: true });
  const page = pdf.addPage([W, H]);

  if (extras.paper) page.drawImage(await pdf.embedJpg(extras.paper), { x: 0, y: 0, width: W, height: H });

  const logoFile = (await JSZip.loadAsync(template)).file('word/media/image1.jpeg');
  if (logoFile) {
    const logo = await pdf.embedJpg(await logoFile.async('uint8array'));
    const w = 111;
    const h = (w * logo.height) / logo.width;
    page.drawImage(logo, { x: (W - w) / 2, y: H - 89.5 - h, width: w, height: h });
  }

  /** One centred line; `top` is its baseline measured from the top of the page, as in the Word file. */
  const line = (text: string, top: number, font: PDFFont, size: number, color = INK) => {
    // a line with no Hebrew (the studio's) is left to right even on the Hebrew certificate
    const drawn = lines.rtl && HEBREW.test(text) ? forFontkit(visualOrder(text)) : text;
    const fit = Math.min(size, (size * MAX_WIDTH) / Math.max(1, font.widthOfTextAtSize(drawn, size)));
    page.drawText(drawn, { x: (W - font.widthOfTextAtSize(drawn, fit)) / 2, y: H - top, size: fit, font, color });
  };

  line(lines.date, 185, bold, 14);
  line(lines.certify, 239.5, bold, 18);
  lines.body.forEach((text, i) => line(text, [290.6, 316.1, 341.6, 366.5, 392][i], bold, 14));
  line(lines.signer, 464.7, bold, 14);
  if (extras.signature) {
    const sig = await pdf.embedPng(extras.signature);
    const w = 88;
    const h = (w * sig.height) / sig.width;
    page.drawImage(sig, { x: (W - w) / 2 - 4, y: H - 482, width: w, height: h });
  }
  line(lines.address, 531.5, bold, 11, GREY);
  line(lines.contacts, 557.6, bold, 11, GREY);
  return pdf.save();
}
