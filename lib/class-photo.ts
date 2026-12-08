import { randomBytes } from 'node:crypto';
import { db } from './db';
import { HttpError } from './errors';
import { israeliId } from './israeli-id';
import { DEFAULT_COURSE, DEFAULT_TEACHER, validEmail, type ClassEntry, type ClassPhoto, type JoinInfo, type Role } from './class-photo-core';

/** A photo as a data URL: at most this many bytes once decoded. The join page shrinks photos before sending. */
const MAX_PHOTO = 3_000_000;
/** A class takes at most this many participants through its link. */
const MAX_PARTICIPANTS = 80;

type Sql = Awaited<ReturnType<typeof db>>;

const cls = (r: Record<string, unknown>): ClassPhoto => ({
  id: r.id as string,
  token: r.token as string,
  course: r.course as string,
  month: r.month as number,
  year: r.year as number,
  open: r.open as boolean,
  createdAt: new Date(r.created_at as string).toISOString(),
  ...(r.count !== undefined ? { count: Number(r.count) } : {}),
});
const entry = (r: Record<string, unknown>): ClassEntry => ({
  id: r.id as string,
  role: r.role as Role,
  name: r.name as string,
  idNumber: r.id_number as string,
  email: r.email as string,
  photoVersion: r.has_photo ? String(new Date(r.photo_at as string).getTime()) : '',
  createdAt: new Date(r.created_at as string).toISOString(),
});

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Reads a data URL photo (JPEG, PNG or WebP). */
export function readPhoto(v: unknown): { data: Buffer; mime: string } | null {
  const m = typeof v === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(v) : null;
  if (!m) return null;
  const data = Buffer.from(m[2], 'base64');
  if (!data.length || data.length > MAX_PHOTO) return null;
  return { data, mime: m[1] };
}

function classFields(body: { course?: unknown; month?: unknown; year?: unknown }) {
  const course = text(body.course, 80) || DEFAULT_COURSE;
  const month = Number(body.month);
  const year = Number(body.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) throw new HttpError(400, 'bad_date', 'Choose a month and a year.');
  return { course, month, year };
}

const ENTRY_COLUMNS = 'id, role, name, id_number, email, photo_at, created_at, photo is not null as has_photo';

// ---------- admins ----------

export async function listClasses(): Promise<ClassPhoto[]> {
  const sql = await db();
  const rows = await sql`
    select c.*, (select count(*) from class_entries e where e.class_id = c.id and e.role = 'participant') as count
    from class_photos c order by c.year desc, c.month desc, c.created_at desc`;
  return rows.map(cls);
}

/** A new class. The teachers of the latest class come along, so they are not uploaded again. */
export async function createClass(userId: string, body: { course?: unknown; month?: unknown; year?: unknown }): Promise<ClassPhoto> {
  const f = classFields(body);
  const sql = await db();
  return sql.begin(async (tx) => {
    const [row] = await tx`
      insert into class_photos (token, course, month, year, created_by)
      values (${randomBytes(9).toString('base64url')}, ${f.course}, ${f.month}, ${f.year}, ${userId}) returning *`;
    const [latest] = await tx`select id from class_photos where id <> ${row.id} order by created_at desc limit 1`;
    if (latest)
      await tx`
        insert into class_entries (class_id, role, name, photo, photo_mime)
        select ${row.id}, role, name, photo, photo_mime from class_entries where class_id = ${latest.id} and role <> 'participant'`;
    else await tx`insert into class_entries (class_id, role, name) values (${row.id}, 'teacher', ${DEFAULT_TEACHER})`;
    return cls(row);
  }) as Promise<ClassPhoto>;
}

async function getClass(sql: Sql, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'not_found', 'No such class.');
  const [row] = await sql`select * from class_photos where id = ${id}`;
  if (!row) throw new HttpError(404, 'not_found', 'No such class.');
  return cls(row);
}

export async function classWithEntries(id: string): Promise<{ class: ClassPhoto; entries: ClassEntry[] }> {
  const sql = await db();
  const c = await getClass(sql, id);
  const rows = await sql.unsafe(`select ${ENTRY_COLUMNS} from class_entries where class_id = $1 order by created_at, id`, [id]);
  return { class: c, entries: rows.map(entry) };
}

export async function updateClass(id: string, body: { course?: unknown; month?: unknown; year?: unknown; open?: unknown }): Promise<ClassPhoto> {
  const sql = await db();
  const c = await getClass(sql, id);
  const f = classFields({ course: body.course ?? c.course, month: body.month ?? c.month, year: body.year ?? c.year });
  const open = typeof body.open === 'boolean' ? body.open : c.open;
  const [row] = await sql`update class_photos set course = ${f.course}, month = ${f.month}, year = ${f.year}, open = ${open} where id = ${id} returning *`;
  return cls(row);
}

export async function deleteClass(id: string) {
  const sql = await db();
  await getClass(sql, id);
  await sql`delete from class_photos where id = ${id}`;
}

/** The teacher or the assistant teacher: name, and a photo when one is sent. A teacher with no name is removed. */
export async function setTeacher(id: string, body: { role?: unknown; name?: unknown; photo?: unknown }): Promise<ClassEntry | null> {
  const role = body.role === 'assistant' ? 'assistant' : body.role === 'teacher' ? 'teacher' : null;
  if (!role) throw new HttpError(400, 'bad_role', 'Unknown role.');
  const name = text(body.name, 60);
  const photo = body.photo === undefined || body.photo === null ? null : readPhoto(body.photo);
  if (body.photo && !photo) throw new HttpError(400, 'bad_photo', 'The photo could not be read.');
  const sql = await db();
  await getClass(sql, id);
  const [current] = await sql`select id from class_entries where class_id = ${id} and role = ${role}`;
  if (!name) {
    if (current) await sql`delete from class_entries where id = ${current.id}`;
    return null;
  }
  const rows = current
    ? photo
      ? await sql`update class_entries set name = ${name}, photo = ${photo.data}, photo_mime = ${photo.mime}, photo_at = now() where id = ${current.id} returning id`
      : await sql`update class_entries set name = ${name} where id = ${current.id} returning id`
    : await sql`insert into class_entries (class_id, role, name, photo, photo_mime) values (${id}, ${role}, ${name}, ${photo?.data ?? null}, ${photo?.mime ?? 'image/jpeg'}) returning id`;
  const [row] = await sql.unsafe(`select ${ENTRY_COLUMNS} from class_entries where id = $1`, [rows[0].id]);
  return entry(row);
}

/** Admins fix a participant's details. */
export async function updateEntry(entryId: string, body: { name?: unknown; idNumber?: unknown; email?: unknown }): Promise<ClassEntry> {
  const sql = await db();
  const [cur] = await sql`select * from class_entries where id = ${entryId}`;
  if (!cur) throw new HttpError(404, 'not_found', 'No such participant.');
  const name = body.name === undefined ? cur.name : text(body.name, 60);
  if (name.length < 2) throw new HttpError(400, 'no_name', 'Write a name.');
  const idNumber = body.idNumber === undefined ? cur.id_number : israeliId(body.idNumber);
  if (idNumber === null) throw new HttpError(400, 'bad_id', 'Write a valid ID number.');
  const email = body.email === undefined ? cur.email : text(body.email, 120).toLowerCase();
  if (email && !validEmail(email)) throw new HttpError(400, 'bad_email', 'Write a valid email address.');
  await sql`update class_entries set name = ${name}, id_number = ${idNumber}, email = ${email} where id = ${entryId}`;
  const [row] = await sql.unsafe(`select ${ENTRY_COLUMNS} from class_entries where id = $1`, [entryId]);
  return entry(row);
}

export async function deleteEntry(entryId: string) {
  const sql = await db();
  await sql`delete from class_entries where id = ${entryId}`;
}

export async function entryPhoto(entryId: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(entryId)) return null;
  const sql = await db();
  const [row] = await sql`select photo, photo_mime from class_entries where id = ${entryId} and photo is not null`;
  return row ? { data: row.photo as Buffer, mime: row.photo_mime as string } : null;
}

// ---------- participants, through the join link (no account needed) ----------

async function classByToken(sql: Sql, token: string) {
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(token)) throw new HttpError(404, 'not_found', 'This link is not valid.');
  const [row] = await sql`select * from class_photos where token = ${token}`;
  if (!row) throw new HttpError(404, 'not_found', 'This link is not valid.');
  return cls(row);
}

export async function joinInfo(token: string): Promise<JoinInfo> {
  const c = await classByToken(await db(), token);
  return { course: c.course, month: c.month, year: c.year, open: c.open };
}

/** A participant sends their name, ID number, email and photo. Sending again with the same ID number replaces the earlier details. */
export async function join(token: string, body: { name?: unknown; idNumber?: unknown; email?: unknown; photo?: unknown; accepted?: unknown }): Promise<{ updated: boolean }> {
  const name = text(body.name, 60);
  const idNumber = israeliId(body.idNumber);
  const email = text(body.email, 120).toLowerCase();
  if (name.length < 2) throw new HttpError(400, 'no_name', 'Write your full name.');
  if (!idNumber) throw new HttpError(400, 'bad_id', 'Write a valid ID number.');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', 'Write a valid email address.');
  const photo = readPhoto(body.photo);
  if (!photo) throw new HttpError(400, 'bad_photo', 'Choose a photo.');
  if (body.accepted !== true) throw new HttpError(400, 'not_accepted', 'Agree to appear in the class photo.');
  const sql = await db();
  const c = await classByToken(sql, token);
  if (!c.open) throw new HttpError(403, 'closed', 'This class photo is closed.');
  const [cur] = await sql`select id from class_entries where class_id = ${c.id} and role = 'participant' and id_number = ${idNumber}`;
  if (cur) {
    await sql`update class_entries set name = ${name}, email = ${email}, photo = ${photo.data}, photo_mime = ${photo.mime}, photo_at = now() where id = ${cur.id}`;
    return { updated: true };
  }
  const [{ count }] = await sql`select count(*)::int as count from class_entries where class_id = ${c.id} and role = 'participant'`;
  if (count >= MAX_PARTICIPANTS) throw new HttpError(403, 'full', 'This class is full.');
  await sql`
    insert into class_entries (class_id, role, name, id_number, email, photo, photo_mime)
    values (${c.id}, 'participant', ${name}, ${idNumber}, ${email}, ${photo.data}, ${photo.mime})`;
  return { updated: false };
}
