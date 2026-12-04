import JSZip from 'jszip';

/**
 * Course-completion certificates, filled in from the studio's Word template. Runs in the browser
 * (the admin page) and in Node (tests). The template marks the places to fill with English words:
 * "Year   month    day" (the date the certificate is given), "full name", "start" (the month the
 * workshop opened) and "year" (the year it opened).
 */

const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const ENGLISH_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface CertificateInput {
  name: string;
  /** the day the certificate is given, YYYY-MM-DD */
  issued: string;
  /** the month the workshop opened, YYYY-MM */
  start: string;
  /** the template's own dark grey page with white text (the default), or the same certificate on white with dark text */
  background?: 'dark' | 'white';
}

/** The same certificate on a white page: the grey page background becomes white and the white text near-black. */
export function onWhite(doc: string): string {
  return doc
    .replace(/<w:background [^>]*\/>/, '<w:background w:color="FFFFFF" w:themeColor="background1" />')
    .replace(/w:color w:val="FFFFFF" w:themeColor="background1"/g, 'w:color w:val="262626" w:themeColor="text1" w:themeTint="D9"');
}

/** "2026-12-04" -> "4 December 2026" */
export function issuedText(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) throw new Error('bad_issued');
  return `${Number(m[3])} ${ENGLISH_MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** "2026-01" -> { month: "ינואר", year: "2026" } */
export function startText(month: string): { month: string; year: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error('bad_start');
  return { month: HEBREW_MONTHS[Number(m[2]) - 1], year: m[1] };
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Puts `value` in place of the run text `<w:t>placeholder</w:t>` (exactly once). */
function fill(doc: string, placeholder: string, value: string): string {
  const pattern = new RegExp(`<w:t(?: [^>]*)?>${placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</w:t>`, 'g');
  const hits = doc.match(pattern)?.length ?? 0;
  if (hits !== 1) throw new Error(`The certificate template should have "${placeholder}" once, it has it ${hits} times.`);
  return doc.replace(pattern, `<w:t xml:space="preserve">${xml(value)}</w:t>`);
}

/** One participant's certificate (.docx) from the template. */
export async function buildCertificate(template: ArrayBuffer | Uint8Array, input: CertificateInput): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template);
  const file = zip.file('word/document.xml');
  if (!file) throw new Error('The certificate template is not a Word document.');
  const start = startText(input.start);
  let doc = await file.async('string');
  // the line is right-to-left: a left-to-right mark keeps "4 December 2026" in its own order
  doc = fill(doc, 'Year   month    day', `\u200E${issuedText(input.issued)}`);
  doc = fill(doc, 'full name', input.name.trim());
  doc = fill(doc, 'start', start.month);
  doc = fill(doc, 'year', start.year);
  if (input.background === 'white') doc = onWhite(doc);
  zip.file('word/document.xml', doc);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** The file a certificate is saved as: the participant's name, without characters a file name cannot have. */
export function certificateFileName(name: string): string {
  return `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'certificate'}.docx`;
}

/** Gives each name its own file name: a second "Dana Levi" is saved as "Dana Levi (2).docx". */
export function uniqueFileNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const base = certificateFileName(n);
    const count = (seen.get(base.toLowerCase()) ?? 0) + 1;
    seen.set(base.toLowerCase(), count);
    return count === 1 ? base : base.replace(/\.docx$/, ` (${count}).docx`);
  });
}

/**
 * The participants' names from a pasted list or a text/CSV file: one per line; in a CSV, the first
 * column. Numbering ("1." / "1)") and empty lines are dropped, and so is a "name" heading line.
 */
export function namesFromText(text: string): string[] {
  return text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.split(/[\t,]/)[0])
    .map((n) => n.replace(/^["']|["']$/g, '').replace(/^\s*\d+\s*[.)\-]\s*/, '').replace(/\s+/g, ' ').trim())
    .filter((n) => n && !/^(שם|שם מלא|שמות|name|full name|names)$/i.test(n));
}

const unxml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** The names in a Word file: one per paragraph (or per table row, first cell). */
export async function namesFromDocx(data: ArrayBuffer | Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(data);
  const doc = (await zip.file('word/document.xml')?.async('string')) ?? '';
  const lines: string[] = [];
  // a table row gives its first cell; any other paragraph gives its text
  const body = doc.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, (row) => {
    const cell = /<w:tc[ >][\s\S]*?<\/w:tc>/.exec(row)?.[0] ?? '';
    lines.push(textOf(cell));
    return '';
  });
  for (const p of body.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) lines.push(textOf(p));
  return namesFromText(lines.join('\n'));
}
const textOf = (x: string) => unxml((x.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join(''));

/** The names in an Excel file: the first column of the first sheet. */
export async function namesFromXlsx(data: ArrayBuffer | Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(data);
  const shared = ((await zip.file('xl/sharedStrings.xml')?.async('string')) ?? '').match(/<si>[\s\S]*?<\/si>/g)?.map((si) => unxml((si.match(/<t(?: [^>]*)?>[^<]*<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join(''))) ?? [];
  const sheetName = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))[0];
  const sheet = sheetName ? await zip.file(sheetName)!.async('string') : '';
  const names: string[] = [];
  for (const row of sheet.match(/<row[ >][\s\S]*?<\/row>/g) ?? []) {
    const cell = /<c r="A\d+"([^>]*)>([\s\S]*?)<\/c>/.exec(row);
    if (!cell) continue;
    const type = /t="(\w+)"/.exec(cell[1])?.[1];
    const v = /<v>([\s\S]*?)<\/v>/.exec(cell[2])?.[1];
    const inline = /<is>([\s\S]*?)<\/is>/.exec(cell[2])?.[1];
    const text = type === 's' && v !== undefined ? shared[Number(v)] : inline !== undefined ? textOf(inline.replace(/<t/g, '<w:t').replace(/<\/t>/g, '</w:t>')) : v !== undefined ? unxml(v) : '';
    names.push(text ?? '');
  }
  return namesFromText(names.join('\n'));
}
