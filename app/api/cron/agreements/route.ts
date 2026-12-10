import { unsignedEmails } from '@/lib/agreements';
import { emailConfigured, sendEmails } from '@/lib/email';
import { json } from '@/lib/auth';

export const maxDuration = 300;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Run by Vercel Cron on the 1st of January (see vercel.json): everyone who has not signed this year's
 * participation agreement gets an email with a week to sign. Vercel sends CRON_SECRET as a bearer token.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'unauthorized' }, 401);
  if (!emailConfigured()) return json({ sent: 0, skipped: 'email is not set up (RESEND_API_KEY, EMAIL_FROM)' });
  const base = process.env.APP_URL || new URL(req.url).origin;
  const link = `${base}/agreement`;
  const people = await unsignedEmails();
  const sent = await sendEmails(
    people.map((p) => {
      const hello = p.name ? `שלום ${p.name},` : 'שלום,';
      const body = 'שנה חדשה התחילה, ויש לחתום מחדש על הסכם ההשתתפות בסדנת צ׳בק. יש שבוע לחתום. מי שלא יחתום תוך שבוע, לא יוכל לקבוע חזרות בסטודיו עד החתימה.';
      return {
        to: p.email,
        subject: 'חתימה שנתית על הסכם ההשתתפות - צ׳בק ישראל',
        text: `${hello}\n\n${body}\n\nלחתימה: ${link}\n\nצ׳בק ישראל`,
        html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6"><p>${escape(hello)}</p><p>${body}</p><p><a href="${link}" style="background:#e01655;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">לחתימה על ההסכם</a></p><p>צ׳בק ישראל</p></div>`,
      };
    })
  );
  return json({ sent, of: people.length });
}
