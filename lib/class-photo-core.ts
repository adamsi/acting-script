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

/**
 * Where everything goes on the A4 class photo: the studio logo and the headline on top, the teachers under them,
 * then the participants in rows from the right, as large as the page allows. A short last row is centred.
 */
export function classLayout(participants: number, hasAssistant: boolean, page = A4) {
  const { width: W, height: H } = page;
  const k = W / 2480;
  const margin = 150 * k;
  const logo = { x: (W - 360 * k) / 2, y: 120 * k, w: 360 * k, h: 235 * k };
  const course = { x: W / 2, y: 450 * k, size: 108 * k };
  const date = { x: W / 2, y: 570 * k, size: 84 * k };

  // the teachers: the teacher on the right, the assistant teacher (if any) on the left, on one base line
  const tw = 470 * k, th = 588 * k, aw = 400 * k, ah = 500 * k, tl = 94 * k, gap = 70 * k;
  const base = 700 * k + th;
  const teachersWidth = hasAssistant ? tw + gap + aw : tw;
  const right = (W + teachersWidth) / 2;
  const teacher = { x: right - tw, y: base - th, w: tw, h: th };
  const teacherLabel = { x: teacher.x, y: base, w: tw, h: tl };
  const assistant = hasAssistant ? { x: teacher.x - gap - aw, y: base - ah, w: aw, h: ah } : null;
  const assistantLabel = assistant ? { x: assistant.x, y: base, w: aw, h: tl * (aw / tw) } : null;
  // a small role line under each teacher card ("מנחה"), then the participants' heading
  const role = { y: base + tl + 44 * k, size: 40 * k };
  const divider = { x: W / 2, y: base + tl + 150 * k, w: 360 * k, size: 44 * k };

  // the participants: the column count that makes the photos largest and still fits the page
  const top = divider.y + 80 * k;
  const bottom = H - margin;
  const n = Math.max(1, participants);
  const gx = 46 * k, gy = 48 * k;
  let best = { cols: 1, w: 0 };
  for (let cols = 2; cols <= 9; cols++) {
    const rows = Math.ceil(n / cols);
    const byWidth = (W - 2 * margin - (cols - 1) * gx) / cols;
    const byHeight = (bottom - top - (rows - 1) * gy) / rows / 1.45; // photo 1.25 + label 0.2
    const w = Math.min(byWidth, byHeight, 430 * k);
    if (w > best.w + 0.5) best = { cols, w };
  }
  const { cols, w: cw } = best;
  const ch = cw * 1.25, cl = cw * 0.2;
  const rows = Math.ceil(n / cols);
  const gridHeight = rows * (ch + cl) + (rows - 1) * gy;
  const gridTop = top + (bottom - top - gridHeight) / 2;
  const people: { photo: Box; label: Box }[] = [];
  for (let i = 0; i < participants; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, participants - row * cols);
    const rowRight = (W + inRow * cw + (inRow - 1) * gx) / 2;
    const col = i % cols;
    const x = rowRight - (col + 1) * cw - col * gx;
    const y = gridTop + row * (ch + cl + gy);
    people.push({ photo: { x, y, w: cw, h: ch }, label: { x, y: y + ch, w: cw, h: cl } });
  }
  return { width: W, height: H, unit: k, logo, course, date, teacher, teacherLabel, assistant, assistantLabel, role, divider, people };
}
