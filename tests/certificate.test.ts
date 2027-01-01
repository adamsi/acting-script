import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { buildCertificate, issuedText, namesFromDocx, namesFromText, namesFromXlsx, startText, uniqueFileNames } from '../lib/certificate';
import { CERTIFICATE_TEMPLATE_DOCX } from '../lib/certificate-template';

const template = Buffer.from(CERTIFICATE_TEMPLATE_DOCX, 'base64');
const textOf = async (docx: Uint8Array) =>
  ((await (await JSZip.loadAsync(docx)).file('word/document.xml')!.async('string')).match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join('');

describe('certificates', () => {
  it('writes the dates in the words the certificate uses', () => {
    expect(issuedText('2026-12-04')).toBe('4 בדצמבר 2026');
    expect(startText('2026-01')).toEqual({ month: 'ינואר', year: '2026' });
  });

  it('fills every place in the template', async () => {
    const text = await textOf(await buildCertificate(template, { name: 'דנה לוי & co', issued: '2026-12-04', start: '2026-03' }));
    expect(text.replace(/\u200F/g, '')).toContain('4 בדצמבר 2026');
    expect(text).toContain('תעודה זו מוענקתלדנה לוי &amp; co'); // two lines: the ל starts the name's line; & escaped in the XML
    expect(text).toContain("על סיום סדנת המבוא לשיטת צ'בק, שנפתחה במרץ 2026."); // worded for everyone
    expect(text).toContain("בהנחיית שחר רוזן, שהוסמך ללמד את השיטה על ידי איוונה צ'בק,");
    expect(text).not.toMatch(/הנני לאשר|סיים/);
    expect(text).toContain('Ivana Chubbuck Studio – West Hollywood, LA.');
    expect(text).toContain('שחר רוזן');
    expect(text).not.toContain('חתימה');
    expect(text).not.toMatch(/full name|Year {3}month|\bstart\b|\byear\b/);
  });

  it('makes the white version: white page, dark text, same words', async () => {
    const zip = await JSZip.loadAsync(await buildCertificate(template, { name: 'דנה לוי', issued: '2026-12-04', start: '2026-03', background: 'white' }));
    const doc = await zip.file('word/document.xml')!.async('string');
    expect(doc).toContain('<w:background w:color="FFFFFF"');
    expect(doc).not.toContain('w:val="FFFFFF"');
    expect(doc).toContain('דנה לוי');
  });

  it('makes the English version, left to right', async () => {
    const zip = await JSZip.loadAsync(await buildCertificate(template, { name: 'Dana Levi', issued: '2026-12-04', start: '2026-03', background: 'white', language: 'en' }));
    const doc = await zip.file('word/document.xml')!.async('string');
    const text = await textOf(await zip.generateAsync({ type: 'uint8array' }));
    expect(text).toContain('December 4, 2026');
    expect(text).toContain('This is to certify thatDana Levi'); // the name is a line of its own
    expect(text).toContain('which began in March 2026.');
    expect(text).toContain('Shahar Rozen');
    expect(text).not.toMatch(/[א-ת]/);
    expect(doc).not.toMatch(/<w:bidi|<w:rtl/);
    const footers = await Promise.all(Object.keys(zip.files).filter((f) => f.startsWith('word/footer')).map((f) => zip.file(f)!.async('string')));
    expect(footers.join('')).toContain('Chubbuck Israel · 7 HaChashmal St., Tel Aviv · Chubbuckisrael@gmail.com'); // one line
  });

  it('sets every text in Arimo', async () => {
    for (const language of ['he', 'en'] as const) {
      const zip = await JSZip.loadAsync(await buildCertificate(template, { name: 'Dana', issued: '2026-12-04', start: '2026-03', background: 'white', language }));
      const styles = await zip.file('word/styles.xml')!.async('string');
      expect(styles).toContain('<w:rFonts w:ascii="Arimo" w:eastAsia="Arimo" w:hAnsi="Arimo" w:cs="Arimo" />');
      expect(styles).not.toMatch(/Theme="minor/);
    }
  });

  it('adds the paper, the signature picture and the embedded font', async () => {
    const { readFileSync } = await import('fs');
    const asset = (f: string) => new Uint8Array(readFileSync(`public/certificate/${f}`));
    const extras = { paper: asset('paper.jpg'), signature: asset('signature.png'), regular: asset('arimo-regular.ttf'), bold: asset('arimo-bold.ttf') };
    const zip = await JSZip.loadAsync(await buildCertificate(template, { name: 'דנה לוי', issued: '2026-12-04', start: '2026-03', background: 'white' }, extras));
    const doc = await zip.file('word/document.xml')!.async('string');
    expect(doc).toContain('r:embed="rIdCertPaper"');
    expect(doc).toContain('behindDoc="1"');
    expect(doc).toContain('r:embed="rIdCertSignature"');
    expect(doc).not.toContain('Requires="wpi"'); // the ink strokes are replaced by the picture
    expect(zip.file('word/media/certificate-paper.jpeg')).toBeTruthy();
    const table = await zip.file('word/fontTable.xml')!.async('string');
    expect(table).toMatch(/<w:font w:name="Arimo">[\s\S]*<w:embedRegular r:id="rIdFont1"[\s\S]*<w:embedBold r:id="rIdFont2"/);
    expect(await zip.file('[Content_Types].xml')!.async('string')).toContain('Extension="odttf"');
    // the stored font is the real font once the key is applied again
    const { obfuscateFont } = await import('../lib/certificate');
    const stored = await zip.file('word/fonts/arimo-regular.odttf')!.async('uint8array');
    expect(Buffer.from(obfuscateFont(stored, '{6B2C9A41-3E5D-4F7A-9C1B-2D8E4F6A7B31}')).equals(Buffer.from(extras.regular))).toBe(true);
  });

  it('makes the PDF, with the Hebrew lines in drawing order', async () => {
    const { visualOrder, buildCertificatePdf } = await import('../lib/certificate-pdf');
    expect(visualOrder('1 בינואר 2027')).toBe('2027 ראוניב 1');
    expect(visualOrder("צ'בק ישראל. רחוב החשמל 7, תל אביב.")).toBe('.ביבא לת ,7 למשחה בוחר .לארשי קב\'צ');
    expect(visualOrder('Ivana Chubbuck Studio – West Hollywood, LA')).toBe('Ivana Chubbuck Studio – West Hollywood, LA');
    const { readFileSync } = await import('fs');
    const asset = (f: string) => new Uint8Array(readFileSync(`public/certificate/${f}`));
    const extras = { paper: asset('paper.jpg'), signature: asset('signature.png'), regular: asset('arimo-regular.ttf'), bold: asset('arimo-bold.ttf') };
    for (const language of ['he', 'en'] as const) {
      const pdf = await buildCertificatePdf(template, { name: 'דנה לוי', issued: '2026-12-04', start: '2026-03', language }, extras);
      expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe('%PDF-');
    }
  });

  it('reads names from a pasted list, a CSV, a Word file and an Excel file', async () => {
    expect(namesFromText('שם מלא\n1. דנה לוי\n\n2) יוסי כהן\r\n"Dana Levi",050-1234567\n')).toEqual(['דנה לוי', 'יוסי כהן', 'Dana Levi']);

    const word = new JSZip();
    word.file('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>דנה</w:t></w:r><w:r><w:t xml:space="preserve"> לוי</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>יוסי כהן</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>050</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>');
    expect(await namesFromDocx(await word.generateAsync({ type: 'uint8array' }))).toEqual(['יוסי כהן', 'דנה לוי']);

    const xl = new JSZip();
    xl.file('xl/sharedStrings.xml', '<sst><si><t>שם</t></si><si><t>דנה לוי</t></si><si><r><t>יוסי </t></r><r><t>כהן</t></r></si></sst>');
    xl.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>5</v></c></row><row r="3"><c r="A3" t="s"><v>2</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>Dana Levi</t></is></c></row></sheetData></worksheet>');
    expect(await namesFromXlsx(await xl.generateAsync({ type: 'uint8array' }))).toEqual(['דנה לוי', 'יוסי כהן', 'Dana Levi']);
  });

  it('names each file after its participant, once', () => {
    expect(uniqueFileNames(['דנה לוי', 'a/b', 'דנה לוי'])).toEqual(['דנה לוי.docx', 'a b.docx', 'דנה לוי (2).docx']);
  });
});
