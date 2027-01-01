import JSZip from 'jszip';

/**
 * Course-completion certificates, filled in from the studio's Word template. Runs in the browser
 * (the admin page) and in Node (tests). The template marks the places to fill with English words:
 * "Year   month    day" (the date the certificate is given, written in Hebrew), "full name" (right after
 * "הנני לאשר ש", with no space), "start" (the month the
 * workshop opened) and "year" (the year it opened).
 */

const ENGLISH_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

export interface CertificateInput {
  name: string;
  /** the day the certificate is given, YYYY-MM-DD */
  issued: string;
  /** the month the workshop opened, YYYY-MM */
  start: string;
  /** the template's own dark grey page with white text (the default), or the same certificate on white with dark text */
  background?: 'dark' | 'white';
  /** Hebrew (the template's own words, the default) or the same certificate in English */
  language?: 'he' | 'en';
}

/**
 * What the tool adds to the template, each optional (the files are in public/certificate):
 * - paper: a full-page picture behind the text (a paper texture with thin corner lines), for the white version
 * - signature: the signature, drawn from the template's own ink strokes, as a picture that every program shows
 * - regular / bold: the Arimo font files, put inside the Word file so it looks the same on a computer without Arimo
 */
export interface CertificateExtras {
  paper?: Uint8Array;
  signature?: Uint8Array;
  regular?: Uint8Array;
  bold?: Uint8Array;
}

/** The start of the Hebrew certificate's main line, before "ל" and the name. */
const HEBREW_LEAD = 'תעודה זו מוענקת ';
const STUDIO = 'Ivana Chubbuck Studio – West Hollywood, LA.';
const CONTACTS = 'Chubbuckisrael@gmail.com · www.chubbuckisrael.com · Facebook: Chubbuck Israel · Instagram: Chubbuckisrael';
/** The studio's pink (from the logo). */
export const BRAND_PINK = 'E91454';

/** The printed name under the signature, in place of the template's word "חתימה". */
const SIGNER = { he: 'שחר רוזן', en: 'Shahar Rozen' };

/** "2026-12-04" -> "December 4, 2026"; "2026-03" -> "March 2026" */
const englishDay = (day: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error('bad_issued');
  return `${ENGLISH_MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
};
const englishMonth = (month: string) => {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error('bad_start');
  return `${ENGLISH_MONTHS[Number(m[2]) - 1]} ${m[1]}`;
};

/** The English certificate, line by line: each Hebrew line of the template (as it reads there) and what replaces it. */
const ENGLISH: [string, (i: CertificateInput) => string][] = [
  ['Year   month    day', (i) => englishDay(i.issued)],
  ['הנני לאשר ש full name', (i) => `This is to certify that ${i.name.trim()}`],
  ["סיים/סיימה סדנת משחק למתחילים בשיטת צ'בק שהתחילה ב start בשנת year", (i) => `has completed a beginners' acting workshop in the Chubbuck Technique, which began in ${englishMonth(i.start)}.`],
  ["הסדנה התקיימה במסגרת הסדנאות של צ'בק ישראל", () => 'The workshop was held as part of the Chubbuck Israel workshops,'],
  ["בהנחיית שחר רוזן שהוסמך ללמד את השיטה על ידי איוונה צ'בק", () => 'led by Shahar Rozen, who was certified to teach the technique by Ivana Chubbuck,'],
  ['Chubbuck Studio – West Hollywood, LA Ivana', () => STUDIO],
  ['היקף הסדנה הוא 18 מפגשים קבוצתיים של 5 שעות אקדמאיות. סה"כ 90 שעות אקדמאיות.', () => 'The workshop consisted of 18 group sessions of 5 academic hours each, 90 academic hours in total.'],
  ['חתימה', () => SIGNER.en],
  ["צ'בק ישראל. רחוב החשמל 7, תל אביב.", () => 'Chubbuck Israel, 7 HaChashmal St., Tel Aviv.'],
];

const paragraphText = (p: string) => unxml((p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join(''));

/**
 * Puts the English lines in place of the Hebrew ones (the first run of each paragraph takes the
 * line and keeps its look; the other runs are emptied) and turns the page left to right.
 */
function toEnglish(part: string, input: CertificateInput, found: Set<string>): string {
  return part
    .replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
      const text = paragraphText(p).trim();
      const line = ENGLISH.find(([he]) => he === text);
      if (!line) return p;
      found.add(line[0]);
      let first = true;
      return p.replace(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g, () => {
        const out = `<w:t xml:space="preserve">${first ? xml(line[1](input)) : ''}</w:t>`;
        first = false;
        return out;
      });
    })
    .replace(/<w:bidi ?\/>|<w:rtl ?\/>|<w:rtlGutter ?\/>/g, '');
}

/** The same certificate on a white page: the grey page background becomes white and the white text near-black. */
export function onWhite(doc: string): string {
  return doc
    .replace(/<w:background [^>]*\/>/, '<w:background w:color="FFFFFF" w:themeColor="background1" />')
    .replace(/w:color w:val="FFFFFF" w:themeColor="background1"/g, 'w:color w:val="262626" w:themeColor="text1" w:themeTint="D9"');
}

/** The certificate's lines as they read (the Word template's words), for the PDF. */
export function certificateLines(input: CertificateInput) {
  const name = input.name.trim();
  const contacts = 'Chubbuckisrael@gmail.com       www.chubbuckisrael.com      Facebook: Chubbuck Israel    Instagram:  Chubbuckisrael';
  if (input.language === 'en') {
    const en = (he: string) => ENGLISH.find(([h]) => h === he)![1](input);
    return {
      rtl: false,
      date: englishDay(input.issued),
      certify: en('הנני לאשר ש full name'),
      body: ENGLISH.slice(2, 7).map(([, f]) => f(input)),
      signer: SIGNER.en,
      address: en("צ'בק ישראל. רחוב החשמל 7, תל אביב."),
      contacts,
      lead: 'This is to certify that',
      name,
      footer: `Chubbuck Israel · 7 HaChashmal St., Tel Aviv · ${CONTACTS}`,
    };
  }
  const start = startText(input.start);
  return {
    rtl: true,
    date: issuedText(input.issued),
    certify: `${HEBREW_LEAD}ל${name}`,
    body: [
      `על סיום סדנת משחק למתחילים בשיטת צ'בק, שנפתחה ב${start.month} ${start.year}.`,
      "הסדנה התקיימה במסגרת הסדנאות של צ'בק ישראל,",
      "בהנחיית שחר רוזן, שהוסמך ללמד את השיטה על ידי איוונה צ'בק,",
      STUDIO,
      'היקף הסדנה הוא 18 מפגשים קבוצתיים של 5 שעות אקדמאיות. סה"כ 90 שעות אקדמאיות.',
    ],
    signer: SIGNER.he,
    address: "צ'בק ישראל. רחוב החשמל 7, תל אביב.",
    contacts,
    lead: `${HEBREW_LEAD}ל`,
    name,
    footer: `צ'בק ישראל · רחוב החשמל 7, תל אביב · ${CONTACTS}`,
  };
}

/** "2026-12-04" -> "4 בדצמבר 2026" */
export function issuedText(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error('bad_issued');
  return `${Number(m[3])} ב${HEBREW_MONTHS[Number(m[2]) - 1]} ${m[1]}`;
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

/** The certificate's font: Arimo for every script (the template's styles use the theme fonts, Calibri and Arial). */
export const CERTIFICATE_FONT = 'Arimo';
export function withFont(styles: string, font = CERTIFICATE_FONT): string {
  return styles.replace(/<w:rFonts [^>]*\/>/g, `<w:rFonts w:ascii="${font}" w:eastAsia="${font}" w:hAnsi="${font}" w:cs="${font}" />`);
}

/** One participant's certificate (.docx) from the template. */
export async function buildCertificate(template: ArrayBuffer | Uint8Array, input: CertificateInput, extras: CertificateExtras = {}): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template);
  // every part in Arimo: the styles, and the runs of the body, headers and footers that name a font of their own
  for (const name of Object.keys(zip.files).filter((f) => /^word\/(styles|document|header\d*|footer\d*)\.xml$/.test(f))) {
    zip.file(name, withFont(await zip.file(name)!.async('string')));
  }
  const file = zip.file('word/document.xml');
  if (!file) throw new Error('The certificate template is not a Word document.');
  if (input.language === 'en') {
    const found = new Set<string>();
    for (const name of Object.keys(zip.files).filter((f) => /^word\/(document|styles|header\d*|footer\d*)\.xml$/.test(f))) {
      let part = toEnglish(await zip.file(name)!.async('string'), input, found);
      if (name === 'word/document.xml' && input.background === 'white') part = onWhite(part);
      zip.file(name, part);
    }
    const missing = ENGLISH.filter(([he]) => !found.has(he)).map(([he]) => he);
    if (missing.length) throw new Error(`The certificate template has changed; these lines were not found: ${missing.join(' | ')}`);
  } else {
    const start = startText(input.start);
    let doc = await file.async('string');
    // the date as the lines under it: a right-to-left run (which keeps "4 בדצמבר 2026" in reading order), bold, in Arimo
    doc = fill(doc, 'Year   month    day', issuedText(input.issued));
    doc = doc.replace(/(<w:r(?: [^>]*)?><w:rPr>)((?:(?!<\/w:rPr>)[\s\S])*?)(<\/w:rPr><w:t xml:space="preserve">[^<]*\d{4}<\/w:t><\/w:r>)/, (m, open, props, close) =>
      m.includes(issuedText(input.issued)) ? `${open}${props.replace(/<w:b ?\/>|<w:bCs ?\/>|<w:rtl ?\/>/g, '').replace(/(<w:color )/, '<w:b /><w:bCs />$1')}<w:rtl />${close}` : m
    );
    // Worded for everyone, with no verb that has a gender ("סיים/סיימה"):
    // "תעודה זו מוענקת לדנה לוי / על סיום סדנת משחק … שנפתחה במרץ 2026". The name goes in the ל's own run, so
    // no program can show a gap between them.
    const lines = certificateLines(input);
    doc = fill(doc, 'הנני לאשר ', HEBREW_LEAD);
    doc = fill(doc, 'ש ', `ל${input.name.trim()}`);
    doc = fill(doc, 'full name', '');
    doc = setLine(doc, "סיים/סיימה סדנת משחק למתחילים בשיטת צ'בק שהתחילה ב start בשנת year", lines.body[0]);
    doc = setLine(doc, "הסדנה התקיימה במסגרת הסדנאות של צ'בק ישראל", lines.body[1]);
    doc = setLine(doc, "בהנחיית שחר רוזן שהוסמך ללמד את השיטה על ידי איוונה צ'בק", lines.body[2]);
    // the studio's line in the order it is read, left to right, so every program shows "Ivana Chubbuck Studio – …, LA."
    doc = setLine(doc, 'Chubbuck Studio – West Hollywood, LA Ivana', STUDIO, 'ltr');
    doc = setLine(doc, 'חתימה', SIGNER.he);
    if (input.background === 'white') doc = onWhite(doc);
    zip.file('word/document.xml', doc);
  }
  await restyle(zip, input);
  await addExtras(zip, extras);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** A paragraph of one run, in Arimo. */
function paragraph(text: string, o: { size: number; bold?: boolean; color: string; rtl: boolean; pPr?: string }): string {
  const rPr = `<w:rPr><w:rFonts w:ascii="${CERTIFICATE_FONT}" w:eastAsia="${CERTIFICATE_FONT}" w:hAnsi="${CERTIFICATE_FONT}" w:cs="${CERTIFICATE_FONT}" />${o.bold ? '<w:b /><w:bCs />' : ''}<w:color w:val="${o.color}" /><w:sz w:val="${o.size}" /><w:szCs w:val="${o.size}" />${o.rtl ? '<w:rtl />' : ''}</w:rPr>`;
  return `<w:p><w:pPr>${o.pPr ?? ''}<w:jc w:val="center" />${rPr}</w:pPr><w:r>${rPr}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
}

/** Replaces the one paragraph whose text is `was` (trimmed) with `to`. */
function replaceParagraph(part: string, was: string, to: string): string {
  let hits = 0;
  const flat = (t: string) => t.replace(/\s+/g, ' ').trim();
  const out = part.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => (flat(paragraphText(p)) === flat(was) ? (hits++, to) : p));
  if (hits !== 1) throw new Error(`The certificate should have the line "${was}" once, it has it ${hits} times.`);
  return out;
}

/**
 * The look: the participant's name large on a line of its own, a short pink line under it; the details in
 * regular weight (only the line of the workshop stays bold); the address and contacts in one small light line.
 */
async function restyle(zip: JSZip, input: CertificateInput) {
  const lines = certificateLines(input);
  const rtl = lines.rtl;
  const white = input.background === 'white';
  const [ink, soft, faint] = white ? ['262626', '4D4D4D', '8C8C8C'] : ['FFFFFF', 'E6E6E6', 'BFBFBF'];
  let doc = await zip.file('word/document.xml')!.async('string');
  doc = replaceParagraph(
    doc,
    lines.certify,
    paragraph(lines.lead, { size: 28, color: soft, rtl, pPr: '<w:spacing w:before="60" w:after="20" />' }) +
      paragraph(lines.name, {
        size: 60,
        bold: true,
        color: ink,
        rtl,
        // the border is as wide as the paragraph: the indents make it a short line under the name
        pPr: `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="${BRAND_PINK}" /></w:pBdr><w:spacing w:after="220" /><w:ind w:left="4800" w:right="4800" />`,
      })
  );
  for (const text of lines.body.slice(1)) {
    doc = doc.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => (paragraphText(p).trim() === text ? p.replace(/<w:b ?\/>|<w:bCs ?\/>/g, '').replace(/<w:color [^>]*\/>/g, `<w:color w:val="${soft}" />`) : p));
  }
  // the larger name takes room: the page starts a little higher, so everything stays on one page
  doc = doc.replace(/(<w:pgMar [^>]*w:top=")1800(")/, '$11250$2');
  zip.file('word/document.xml', doc);
  for (const name of Object.keys(zip.files).filter((f) => /^word\/footer\d*\.xml$/.test(f))) {
    const part = await zip.file(name)!.async('string');
    if (!part.includes('Chubbuckisrael@gmail.com')) continue;
    const footer = paragraph(lines.footer, { size: 17, color: faint, rtl, pPr: '<w:pStyle w:val="Footer" />' });
    zip.file(name, replaceParagraph(replaceParagraph(part, lines.address, footer), lines.contacts, ''));
  }
}

/** Puts `text` in place of the paragraph that reads `was` (its first run keeps the look, the others are emptied). */
function setLine(doc: string, was: string, text: string, dir?: 'ltr'): string {
  let hits = 0;
  const out = doc.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
    if (paragraphText(p).trim() !== was) return p;
    hits++;
    let first = true;
    const q = p.replace(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g, () => {
      const t = `<w:t xml:space="preserve">${first ? xml(text) : ''}</w:t>`;
      first = false;
      return t;
    });
    // a left-to-right paragraph: its runs lose <w:rtl/>, and the paragraph says it is not right to left
    return dir === 'ltr' ? q.replace(/<w:rtl ?\/>/g, '').replace(/<w:pPr>(?:<w:bidi ?\/>)?/, '<w:pPr><w:bidi w:val="0" />') : q;
  });
  if (hits !== 1) throw new Error(`The certificate template should have the line "${was}" once, it has it ${hits} times.`);
  return out;
}

const EMU_PER_TWIP = 635;
const PIC_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
/** Where the template's ink signature is (EMU, relative to its paragraph and column, as Word placed the ink). */
const SIGNATURE_BOX = { x: 3764573, y: -95399, cx: 1114434, cy: 768204 }; // where the ink was, its strokes just over the printed name
const INK_RUN = /<w:r(?: [^>]*)?>(?:<w:rPr>(?:(?!<\/w:rPr>)[\s\S])*<\/w:rPr>)?<mc:AlternateContent><mc:Choice Requires="wpi">[\s\S]*?<\/mc:AlternateContent><\/w:r>/g;

function picture(o: { id: number; name: string; rel: string; cx: number; cy: number; behind: boolean; h: string; v: string }): string {
  return (
    `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${o.behind ? 0 : 251660000}" behindDoc="${o.behind ? 1 : 0}" locked="${o.behind ? 1 : 0}" layoutInCell="1" allowOverlap="1">` +
    `<wp:simplePos x="0" y="0"/>${o.h}${o.v}<wp:extent cx="${o.cx}" cy="${o.cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>` +
    `<wp:docPr id="${o.id}" name="${o.name}"/><wp:cNvGraphicFramePr/><a:graphic ${PIC_NS}><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic><pic:nvPicPr><pic:cNvPr id="${o.id}" name="${o.name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${o.rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${o.cx}" cy="${o.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`
  );
}

/** Adds a relationship to a .rels part and returns its id. */
function addRel(rels: string, id: string, type: string, target: string): string {
  return rels.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`);
}

/**
 * A font inside a Word file is stored "obfuscated": its first 32 bytes XOR the font key (a GUID, its bytes in
 * reverse order), as the Office Open XML standard says.
 */
export function obfuscateFont(font: Uint8Array, guid: string): Uint8Array {
  const hex = guid.replace(/[{}-]/g, '');
  const key = Array.from({ length: 16 }, (_, i) => parseInt(hex.substr(30 - i * 2, 2), 16));
  const out = new Uint8Array(font);
  for (let i = 0; i < 32 && i < out.length; i++) out[i] ^= key[i % 16];
  return out;
}

async function addExtras(zip: JSZip, extras: CertificateExtras) {
  const docFile = 'word/document.xml';
  const relsFile = 'word/_rels/document.xml.rels';
  let doc = await zip.file(docFile)!.async('string');
  let rels = await zip.file(relsFile)!.async('string');
  if (extras.paper) {
    const page = /<w:pgSz w:w="(\d+)" w:h="(\d+)"/.exec(doc);
    const [cx, cy] = page ? [Number(page[1]) * EMU_PER_TWIP, Number(page[2]) * EMU_PER_TWIP] : [10692130, 7560310];
    zip.file('word/media/certificate-paper.jpeg', extras.paper);
    rels = addRel(rels, 'rIdCertPaper', 'image', 'media/certificate-paper.jpeg');
    const run = picture({ id: 9101, name: 'Paper', rel: 'rIdCertPaper', cx, cy, behind: true, h: '<wp:positionH relativeFrom="page"><wp:align>center</wp:align></wp:positionH>', v: '<wp:positionV relativeFrom="page"><wp:align>center</wp:align></wp:positionV>' });
    // in the first paragraph of the body, after its properties
    doc = doc.replace(/(<w:body>\s*<w:p[ >](?:(?!<\/w:p>)[\s\S])*?)(<\/w:pPr>|(?=<w:r[ >]))/, (_, head, end) => `${head}${end ?? ''}${run}`);
  }
  if (extras.signature) {
    const inks = doc.match(INK_RUN)?.length ?? 0;
    if (inks) {
      zip.file('word/media/certificate-signature.png', extras.signature);
      rels = addRel(rels, 'rIdCertSignature', 'image', 'media/certificate-signature.png');
      const b = SIGNATURE_BOX;
      const run = picture({ id: 9102, name: 'Signature', rel: 'rIdCertSignature', cx: b.cx, cy: b.cy, behind: false, h: `<wp:positionH relativeFrom="column"><wp:posOffset>${b.x}</wp:posOffset></wp:positionH>`, v: `<wp:positionV relativeFrom="paragraph"><wp:posOffset>${b.y}</wp:posOffset></wp:positionV>` });
      let first = true;
      doc = doc.replace(INK_RUN, () => {
        const r = first ? run : '';
        first = false;
        return r;
      });
    }
  }
  zip.file(docFile, doc);
  zip.file(relsFile, rels);
  if (extras.regular || extras.bold) await embedFont(zip, extras);
}

/** Puts Arimo (regular and bold) inside the Word file. */
async function embedFont(zip: JSZip, extras: CertificateExtras) {
  const tableFile = 'word/fontTable.xml';
  const table = await zip.file(tableFile)?.async('string');
  if (!table) return;
  let rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  let embeds = '';
  const faces = [['Regular', extras.regular, '{6B2C9A41-3E5D-4F7A-9C1B-2D8E4F6A7B31}'], ['Bold', extras.bold, '{9D4E1B72-5A6C-4B8D-8E2F-3C7A9B1D5E42}']] as const;
  faces.forEach(([face, font, key], i) => {
    if (!font) return;
    zip.file(`word/fonts/arimo-${face.toLowerCase()}.odttf`, obfuscateFont(font, key));
    rels = addRel(rels, `rIdFont${i + 1}`, 'font', `fonts/arimo-${face.toLowerCase()}.odttf`);
    embeds += `<w:embed${face} r:id="rIdFont${i + 1}" w:fontKey="${key}"/>`;
  });
  const font = `<w:font w:name="${CERTIFICATE_FONT}"><w:panose1 w:val="020B0604020202020204"/><w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/>${embeds}</w:font>`;
  let t = table.replace(/<w:font w:name="Arimo">[\s\S]*?<\/w:font>/, '');
  if (!/xmlns:r=/.test(t)) t = t.replace('<w:fonts ', '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
  zip.file(tableFile, t.replace('</w:fonts>', `${font}</w:fonts>`));
  zip.file('word/_rels/fontTable.xml.rels', rels);
  const typesFile = '[Content_Types].xml';
  const types = await zip.file(typesFile)!.async('string');
  if (!types.includes('Extension="odttf"')) zip.file(typesFile, types.replace('<Default ', '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Default '));
  const settings = await zip.file('word/settings.xml')?.async('string');
  if (settings && !settings.includes('<w:embedTrueTypeFonts')) {
    // its place in the settings is after these, if they are there
    const after = /<w:(?:displayBackgroundShape|doNotDisplayPageBoundaries|removeDateAndTime|removePersonalInformation|zoom|view|writeProtection)[^>]*\/>/g;
    let at = -1;
    for (const m of settings.matchAll(after)) at = Math.max(at, m.index! + m[0].length);
    const s = at >= 0 ? settings.slice(0, at) + '<w:embedTrueTypeFonts/><w:saveSubsetFonts/>' + settings.slice(at) : settings.replace(/(<w:settings[^>]*>)/, '$1<w:embedTrueTypeFonts/><w:saveSubsetFonts/>');
    zip.file('word/settings.xml', s);
  }
}

/** The file a certificate is saved as: the participant's name, without characters a file name cannot have. */
export function certificateFileName(name: string, ext = 'docx'): string {
  return `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'certificate'}.${ext}`;
}

/** Gives each name its own file name: a second "Dana Levi" is saved as "Dana Levi (2).docx". */
export function uniqueFileNames(names: string[], ext = 'docx'): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const base = certificateFileName(n, ext);
    const count = (seen.get(base.toLowerCase()) ?? 0) + 1;
    seen.set(base.toLowerCase(), count);
    return count === 1 ? base : base.replace(new RegExp(`\\.${ext}$`), ` (${count}).${ext}`);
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
