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

/** Where everything goes on the class photo, for a canvas `width` wide. Participants fill rows right to left; a short last row is centred. */
export function classLayout(participants: number, width = 2000) {
  const u = width / 923; // the original poster is 923 px wide
  const header = {
    // left: the assistant teacher; centre: the teacher; right: the studio logo
    assistant: { x: 41 * u, y: 455 * u, w: 222 * u, h: 254 * u },
    assistantLabel: { x: 41 * u, y: 718 * u, w: 222 * u, h: 36 * u },
    teacher: { x: 305 * u, y: 393 * u, w: 314 * u, h: 316 * u },
    teacherLabel: { x: 305 * u, y: 718 * u, w: 314 * u, h: 36 * u },
    bars: [
      { x: 41 * u, y: 406 * u, w: 222 * u, h: 34 * u },
      { x: 659 * u, y: 406 * u, w: 222 * u, h: 34 * u },
      { x: 659 * u, y: 455 * u, w: 222 * u, h: 254 * u },
      { x: 659 * u, y: 722 * u, w: 222 * u, h: 34 * u },
    ],
    logo: { x: 659 * u, y: 511 * u, w: 222 * u, h: 145 * u },
  };
  const top = 349; // where the poster starts in the original, which has a black margin above
  const shift = (b: Box): Box => ({ ...b, y: b.y - (top - 40) * u });
  const title = { x: width / 2, y: (803 - top + 40) * u, size: 40 * u };
  const cols = 5;
  const cell = { w: 162 * u, h: 202 * u, label: 33 * u, gapX: 10.5 * u, gapY: 20 * u };
  const gridTop = (853 - top + 40) * u;
  const rowH = cell.h + cell.label + cell.gapY;
  const rows = Math.max(1, Math.ceil(participants / cols));
  const rowWidth = (n: number) => n * cell.w + (n - 1) * cell.gapX;
  const people: { photo: Box; label: Box }[] = [];
  for (let i = 0; i < participants; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, participants - row * cols);
    const right = (width + rowWidth(inRow)) / 2; // the row is centred
    const col = i % cols;
    const x = right - (col + 1) * cell.w - col * cell.gapX;
    const y = gridTop + row * rowH;
    people.push({ photo: { x, y, w: cell.w, h: cell.h }, label: { x, y: y + cell.h, w: cell.w, h: cell.label } });
  }
  const height = Math.round(gridTop + rows * rowH - cell.gapY + 48 * u);
  return {
    width,
    height,
    unit: u,
    assistant: shift(header.assistant),
    assistantLabel: shift(header.assistantLabel),
    teacher: shift(header.teacher),
    teacherLabel: shift(header.teacherLabel),
    bars: header.bars.map(shift),
    logo: shift(header.logo),
    title,
    people,
  };
}
