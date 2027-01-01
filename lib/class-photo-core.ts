/** Class photos (תמונת מחזור): what the server, the admin screen and the join page share. */

export const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const DEFAULT_COURSE = 'קורס צ׳בק מתחילים';
export const DEFAULT_TEACHER = 'שחר רוזן';

export type Role = 'participant' | 'teacher' | 'assistant';

/** One class: a course that started in a given month. Participants join it through a link with its token. */
export interface ClassPhoto {
  id: string;
  token: string;
  course: string;
  /** 1-12 */
  month: number;
  year: number;
  /** while open, the join link takes new participants */
  open: boolean;
  createdAt: string;
  /** participants who joined (in lists) */
  count?: number;
}

export interface ClassEntry {
  id: string;
  role: Role;
  name: string;
  idNumber: string;
  email: string;
  /** changes when the photo changes, so the browser fetches the new one */
  photoVersion: string;
  createdAt: string;
}

/** What a participant sees on the join page. */
export interface JoinInfo {
  course: string;
  month: number;
  year: number;
  open: boolean;
}

/** The headline of the photo: "קורס צ׳בק מתחילים - מרץ 2020". */
export const classTitle = (c: { course: string; month: number; year: number }) => `${c.course} - ${HEBREW_MONTHS[c.month - 1]} ${c.year}`;

export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** An A4 page at 300 dpi. */
export const A4 = { width: 2480, height: 3508 };

/** A polaroid card: the white border around the photo, and the deeper white strip under it where the name goes. */
export const POLAROID = { pad: 0.055, label: 0.2 };

/** The card around a photo box of a given width. */
function polaroid(x: number, y: number, w: number) {
  const pad = w * POLAROID.pad;
  const pw = w - 2 * pad;
  const ph = pw * 1.25;
  const lh = w * POLAROID.label;
  return { frame: { x, y, w, h: pad + ph + lh }, photo: { x: x + pad, y: y + pad, w: pw, h: ph }, label: { x: x + pad, y: y + pad + ph, w: pw, h: lh } };
}
const cardHeight = (w: number) => w * (POLAROID.pad + (1 - 2 * POLAROID.pad) * 1.25 + POLAROID.label);

/**
 * Where everything goes on the A4 class photo, like the studio's framed posters: on top a row of polaroids, the
 * studio logo on the right, the teacher in the middle, the assistant teacher (if any) on the left; the headline under
 * them; then the participants' polaroids in rows from the right, as large as the page allows. A short last row is centred.
 */
export function classLayout(participants: number, hasAssistant: boolean, page = A4) {
  const { width: W, height: H } = page;
  const k = W / 2480;
  const margin = 150 * k;
  const side = 110 * k;

  // the top row, bottoms on one line, right to left: logo, teacher, assistant
  const tw = 560 * k, sw = 440 * k, gap = 80 * k;
  const rowTop = 140 * k;
  const base = rowTop + cardHeight(tw);
  const widths = hasAssistant ? [sw, tw, sw] : [sw, tw];
  let right = (W + widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2;
  const at = (w: number) => {
    const c = polaroid(right - w, base - cardHeight(w), w);
    right -= w + gap;
    return c;
  };
  const logoCard = at(sw);
  const t = at(tw);
  const a = hasAssistant ? at(sw) : null;

  const course = { x: W / 2, y: base + 120 * k, size: 104 * k };
  const date = { x: W / 2, y: base + 230 * k, size: 80 * k };

  // the participants: the column count that makes the cards largest and still fits the page
  const top = base + 300 * k;
  const bottom = H - margin;
  const n = Math.max(1, participants);
  const gx = 50 * k, gy = 50 * k;
  let best = { cols: 1, w: 0 };
  for (let cols = 2; cols <= 9; cols++) {
    const rows = Math.ceil(n / cols);
    const byWidth = (W - 2 * side - (cols - 1) * gx) / cols;
    const byHeight = (bottom - top - (rows - 1) * gy) / rows / cardHeight(1);
    const w = Math.min(byWidth, byHeight, 470 * k);
    if (w > best.w + 0.5) best = { cols, w };
  }
  const { cols, w: cw } = best;
  const ch = cardHeight(cw);
  const rows = Math.ceil(n / cols);
  // room to spare (cards held back by the page width) opens the rows a little, and the rest goes under the grid
  const spare = bottom - top - (rows * ch + (rows - 1) * gy);
  const rowGap = gy + Math.min(spare / (rows + 1), 70 * k);
  const gridTop = top + Math.max(0, (spare - (rowGap - gy) * (rows - 1)) / 3);
  const people: { frame: Box; photo: Box; label: Box }[] = [];
  for (let i = 0; i < participants; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, participants - row * cols);
    const rowRight = (W + inRow * cw + (inRow - 1) * gx) / 2;
    const col = i % cols;
    people.push(polaroid(rowRight - (col + 1) * cw - col * gx, gridTop + row * (ch + rowGap), cw));
  }
  return {
    width: W, height: H, unit: k, logo: logoCard, course, date,
    teacher: t.photo, teacherLabel: t.label, teacherFrame: t.frame,
    assistant: a?.photo ?? null, assistantLabel: a?.label ?? null, assistantFrame: a?.frame ?? null,
    people,
  };
}
