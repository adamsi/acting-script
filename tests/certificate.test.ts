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
    expect(text).toContain('הנני לאשר שדנה לוי &amp; co'); // no space after ש; & escaped in the XML
    expect(text).toContain('שהתחילה ב מרץ בשנת 2026');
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
    expect(text).toContain('This is to certify that Dana Levi');
    expect(text).toContain('which began in March 2026');
    expect(text).toContain('Signature');
    expect(text).not.toMatch(/[א-ת]/);
    expect(doc).not.toMatch(/<w:bidi|<w:rtl/);
    const footers = await Promise.all(Object.keys(zip.files).filter((f) => f.startsWith('word/footer')).map((f) => zip.file(f)!.async('string')));
    expect(footers.join('')).toContain('Chubbuck Israel, 7 HaChashmal St., Tel Aviv.');
  });

  it('sets every text in Arimo', async () => {
    for (const language of ['he', 'en'] as const) {
      const zip = await JSZip.loadAsync(await buildCertificate(template, { name: 'Dana', issued: '2026-12-04', start: '2026-03', background: 'white', language }));
      const styles = await zip.file('word/styles.xml')!.async('string');
      expect(styles).toContain('<w:rFonts w:ascii="Arimo" w:eastAsia="Arimo" w:hAnsi="Arimo" w:cs="Arimo" />');
      expect(styles).not.toMatch(/Theme="minor/);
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
