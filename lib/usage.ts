import { db } from './db';
import type { AppSettings } from './settings';

/**
 * Notes one request to Inworld: who asked, and how many characters were sent (what Inworld bills by).
 * `personal`: it was made with the account's own Inworld key, so it is not on the shared bill.
 * Never fails the request it belongs to.
 */
export async function recordTts(userId: string, kind: 'tts' | 'preview', characters: number, personal: boolean) {
  try {
    const sql = await db();
    await sql`insert into usage_events (user_id, kind, amount, personal) values (${userId}, ${kind}, ${characters}, ${personal})`;
  } catch (e) {
    console.error('could not record usage', e);
  }
}

export interface UserUsage {
  userId: string;
  email: string | null;
  /** characters sent to Inworld with the shared key */
  characters: number;
  /** characters sent with the account's own key (not on the shared bill) */
  personalCharacters: number;
  recordings: number;
  previews: number;
  scenes: number;
  /** estimated cost of `characters` in US dollars */
  cost: number;
  /** estimated cost of this user's Gemini requests */
  geminiCost: number;
  /** Inworld (shared key only) + Gemini */
  totalCost: number;
}

export interface UsageReport {
  /** first day of the month the report covers (UTC) */
  month: string;
  pricePerMillion: number;
  users: UserUsage[];
  total: { characters: number; personalCharacters: number; recordings: number; previews: number; scenes: number; cost: number };
  /** Gemini (the language model): requests, tokens and estimated cost this month */
  gemini: { requests: number; inputTokens: number; outputTokens: number; cost: number };
  /** Inworld + Gemini, estimated, US dollars */
  totalCost: number;
  /** balance typed in by the admin, what the shared key used since, and what should be left; null if never set */
  balance: { amount: number; at: string; usedSince: number; remaining: number } | null;
}

/**
 * Gemini Flash list prices in US dollars per million tokens (input, output; thinking is billed as output).
 * Google's introductory price runs until the end of 2026, then the standard price applies.
 */
export const GEMINI_PRICES = [
  { until: '2027-01-01T00:00:00Z', input: 0.75, output: 3.75 },
  { until: '9999-12-31T00:00:00Z', input: 1.5, output: 7.5 },
];

export const costOf = (characters: number, pricePerMillion: number) => Math.round((characters / 1_000_000) * pricePerMillion * 10000) / 10000;

/** Usage of the current calendar month (UTC), per user, most characters first. */
export async function usageReport(settings: AppSettings, emails: (ids: string[]) => Promise<Map<string, string>>): Promise<UsageReport> {
  const sql = await db();
  const rows = await sql`
    select user_id,
           coalesce(sum(amount) filter (where kind in ('tts', 'preview') and not personal), 0)::int as characters,
           coalesce(sum(amount) filter (where kind in ('tts', 'preview') and personal), 0)::int as personal_characters,
           count(*) filter (where kind = 'tts')::int as recordings,
           count(*) filter (where kind = 'preview')::int as previews,
           count(*) filter (where kind = 'create')::int as scenes
    from usage_events
    where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
    group by user_id`;
  const byId = await emails(rows.map((r) => r.user_id as string));
  const price = settings.pricePerMillion;
  const users: UserUsage[] = rows
    .map((r) => ({
      userId: r.user_id as string,
      email: byId.get(r.user_id as string) ?? null,
      characters: r.characters as number,
      personalCharacters: r.personal_characters as number,
      recordings: r.recordings as number,
      previews: r.previews as number,
      scenes: r.scenes as number,
      cost: costOf(r.characters as number, price),
      geminiCost: 0,
      totalCost: 0,
    }))
    .sort((a, b) => b.characters - a.characters || b.recordings - a.recordings);

  const sum = (f: (u: UserUsage) => number) => users.reduce((n, u) => n + f(u), 0);
  const total = {
    characters: sum((u) => u.characters),
    personalCharacters: sum((u) => u.personalCharacters),
    recordings: sum((u) => u.recordings),
    previews: sum((u) => u.previews),
    scenes: sum((u) => u.scenes),
    cost: costOf(sum((u) => u.characters), price),
  };

  let balance: UsageReport['balance'] = null;
  if (settings.balance) {
    const [{ n }] = await sql`
      select coalesce(sum(amount), 0)::int as n from usage_events
      where kind in ('tts', 'preview') and not personal and created_at >= ${settings.balance.at}`;
    const usedSince = costOf(n as number, price);
    balance = { ...settings.balance, usedSince, remaining: Math.round((settings.balance.amount - usedSince) * 10000) / 10000 };
  }
  // Gemini: every answer was metered with its tokens; each is priced by the date it was made.
  const g = await sql`
    select user_id,
           count(*)::int as requests,
           coalesce(sum(input_tokens), 0)::bigint as input,
           coalesce(sum(output_tokens), 0)::bigint as output,
           coalesce(sum(case when created_at < ${GEMINI_PRICES[0].until}::timestamptz
                             then input_tokens * ${GEMINI_PRICES[0].input}::float8 + output_tokens * ${GEMINI_PRICES[0].output}::float8
                             else input_tokens * ${GEMINI_PRICES[1].input}::float8 + output_tokens * ${GEMINI_PRICES[1].output}::float8 end), 0)::float8 / 1000000 as cost
    from gemini_usage
    where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
    group by user_id`;
  const round = (n: number) => Math.round(n * 10000) / 10000;
  const gemini = {
    requests: g.reduce((n, r) => n + (r.requests as number), 0),
    inputTokens: g.reduce((n, r) => n + Number(r.input), 0),
    outputTokens: g.reduce((n, r) => n + Number(r.output), 0),
    cost: round(g.reduce((n, r) => n + (r.cost as number), 0)),
  };
  const totalCost = round(total.cost + gemini.cost);

  // Per user: Inworld on the shared key (a personal key is not on the shared bill) + Gemini.
  const geminiOf = new Map(g.filter((r) => r.user_id).map((r) => [r.user_id as string, r.cost as number]));
  const byUser = new Map(users.map((u) => [u.userId, u]));
  const onlyGemini = [...geminiOf.keys()].filter((id) => !byUser.has(id));
  const moreEmails = onlyGemini.length ? await emails(onlyGemini) : new Map<string, string>();
  for (const id of onlyGemini)
    users.push({ userId: id, email: moreEmails.get(id) ?? null, characters: 0, personalCharacters: 0, recordings: 0, previews: 0, scenes: 0, cost: 0, geminiCost: 0, totalCost: 0 });
  for (const u of users) {
    u.geminiCost = round(geminiOf.get(u.userId) ?? 0);
    u.totalCost = round(u.cost + u.geminiCost);
  }
  users.sort((a, b) => b.totalCost - a.totalCost);

  const now = new Date();
  return { gemini, totalCost, month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(), pricePerMillion: price, users, total, balance };
}

/**
 * Estimated cost this month for each of these users: Inworld on the shared key (a personal key is not on
 * the shared bill) + Gemini, priced like the month's report.
 */
export async function monthCostOf(userIds: string[], pricePerMillion: number): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!userIds.length) return out;
  const sql = await db();
  const month = sql`date_trunc('month', now() at time zone 'utc') at time zone 'utc'`;
  const inworld = await sql`
    select user_id, coalesce(sum(amount), 0)::int as chars from usage_events
    where user_id = any(${userIds}::text[]) and kind in ('tts', 'preview') and not personal and created_at >= ${month}
    group by user_id`;
  const gemini = await sql`
    select user_id,
           coalesce(sum(case when created_at < ${GEMINI_PRICES[0].until}::timestamptz
                             then input_tokens * ${GEMINI_PRICES[0].input}::float8 + output_tokens * ${GEMINI_PRICES[0].output}::float8
                             else input_tokens * ${GEMINI_PRICES[1].input}::float8 + output_tokens * ${GEMINI_PRICES[1].output}::float8 end), 0)::float8 / 1000000 as cost
    from gemini_usage where user_id = any(${userIds}::text[]) and created_at >= ${month}
    group by user_id`;
  for (const r of inworld) out.set(r.user_id as string, costOf(r.chars as number, pricePerMillion));
  for (const r of gemini) out.set(r.user_id as string, Math.round(((out.get(r.user_id as string) ?? 0) + (r.cost as number)) * 10000) / 10000);
  return out;
}
