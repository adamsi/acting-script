import { clerkClient } from '@clerk/nextjs/server';
import { agreementStatus, agreementText, agreementYear, type AgreementStatus } from './agreement-text';
import { validEmail } from './class-photo-core';
import { db } from './db';
import { HttpError } from './errors';
import { israeliId } from './israeli-id';
import { isAdmin } from './plan';

/** A drawn signature as a PNG data URL: at most this many characters. */
const MAX_SIGNATURE = 400_000;

export interface SignedAgreement {
  id: string;
  userId: string;
  year: number;
  name: string;
  idNumber: string;
  phone: string;
  address: string;
  email: string;
  signedAt: string;
  /** PNG data URL; only in the admins' list */
  signature?: string;
}

const row = (r: Record<string, unknown>): SignedAgreement => ({
  id: r.id as string,
  userId: r.user_id as string,
  year: r.year as number,
  name: r.name as string,
  idNumber: r.id_number as string,
  phone: r.phone as string,
  address: r.address as string,
  email: r.email as string,
  signedAt: new Date(r.signed_at as string).toISOString(),
  ...(r.signature ? { signature: r.signature as string } : {}),
});

async function joinedAt(userId: string): Promise<Date> {
  try {
    return new Date((await (await clerkClient()).users.getUser(userId)).createdAt);
  } catch {
    return new Date(); // cannot tell: count from now, so nobody is blocked by mistake
  }
}

/** Whether this account has signed this year, and by when it must. */
export async function statusOf(userId: string, admin?: boolean): Promise<AgreementStatus> {
  const sql = await db();
  const [signed] = await sql`select 1 from agreements where user_id = ${userId} and year = ${agreementYear()} limit 1`;
  return agreementStatus({ signedThisYear: !!signed, joinedAt: await joinedAt(userId), now: new Date(), admin: admin ?? (await isAdmin(userId)) });
}

/** The account's status, and this year's signed agreement if there is one. */
export async function myAgreement(userId: string): Promise<{ status: AgreementStatus; signed: SignedAgreement | null }> {
  const sql = await db();
  const [r] = await sql`
    select id, user_id, year, name, id_number, phone, address, email, signed_at from agreements
    where user_id = ${userId} and year = ${agreementYear()} order by signed_at desc limit 1`;
  return { status: await statusOf(userId), signed: r ? row(r) : null };
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Signing: the details, the drawn signature and the text signed are kept. */
export async function signAgreement(userId: string, body: Record<string, unknown>): Promise<SignedAgreement> {
  const name = text(body.name, 80);
  const idNumber = israeliId(body.idNumber);
  const phone = text(body.phone, 30);
  const address = text(body.address, 160);
  const email = text(body.email, 120).toLowerCase();
  const signature = typeof body.signature === 'string' ? body.signature : '';
  if (body.accepted !== true) throw new HttpError(400, 'not_accepted', 'Confirm that you read and accept the agreement.');
  if (name.length < 2) throw new HttpError(400, 'no_name', 'Write your full name.');
  if (!idNumber) throw new HttpError(400, 'bad_id', 'Write a valid ID number.');
  if (!/^[+\d][\d\s-]{7,}$/.test(phone)) throw new HttpError(400, 'bad_phone', 'Write a phone number.');
  if (address.length < 3) throw new HttpError(400, 'no_address', 'Write your address.');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', 'Write a valid email address.');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > MAX_SIGNATURE) throw new HttpError(400, 'no_signature', 'Sign in the box.');
  const sql = await db();
  const [r] = await sql`
    insert into agreements (user_id, year, name, id_number, phone, address, email, signature, text)
    values (${userId}, ${agreementYear()}, ${name}, ${idNumber}, ${phone}, ${address}, ${email}, ${signature}, ${agreementText()})
    returning id, user_id, year, name, id_number, phone, address, email, signed_at`;
  return row(r);
}

export interface UnsignedUser {
  id: string;
  name: string;
  email: string;
  deadline: string;
  blocked: boolean;
}

/** Every account (newest first, up to 2000), for the admins' list and the January email. */
export async function allUsers(): Promise<{ id: string; name: string; email: string; createdAt: Date }[]> {
  const client = await clerkClient();
  const out = [];
  for (let offset = 0; offset < 2000; offset += 500) {
    const page = await client.users.getUserList({ limit: 500, offset, orderBy: '-created_at' });
    for (const u of page.data) {
      const primary = u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId) ?? u.emailAddresses[0];
      out.push({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(' '), email: primary?.emailAddress ?? '', createdAt: new Date(u.createdAt) });
    }
    if (page.data.length < 500) break;
  }
  return out;
}

/** Admins: this year's signed agreements with the signatures, and the accounts that have not signed yet. */
export async function agreementsReport(userId: string, year = agreementYear()): Promise<{ year: number; signed: SignedAgreement[]; unsigned: UnsignedUser[] }> {
  if (!(await isAdmin(userId))) throw new HttpError(403, 'forbidden', 'Admins only.');
  const sql = await db();
  const rows = await sql`select * from agreements where year = ${year} order by signed_at desc`;
  const signed = rows.map(row);
  const signedIds = new Set(signed.map((s) => s.userId));
  const now = new Date();
  const unsigned: UnsignedUser[] = [];
  if (year === agreementYear()) {
    for (const u of await allUsers()) {
      if (signedIds.has(u.id)) continue;
      const st = agreementStatus({ signedThisYear: false, joinedAt: u.createdAt, now, admin: false });
      unsigned.push({ id: u.id, name: u.name, email: u.email, deadline: st.deadline, blocked: st.blocked });
    }
  }
  return { year, signed, unsigned };
}

/** Accounts that have not signed this year: name and email, for the January reminder. */
export async function unsignedEmails(): Promise<{ name: string; email: string }[]> {
  const sql = await db();
  const signed = new Set((await sql`select user_id from agreements where year = ${agreementYear()}`).map((r) => r.user_id as string));
  return (await allUsers()).filter((u) => u.email && !signed.has(u.id)).map((u) => ({ name: u.name, email: u.email }));
}
