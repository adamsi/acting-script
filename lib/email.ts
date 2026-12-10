/**
 * Sending email through Resend (resend.com). Needs RESEND_API_KEY, and EMAIL_FROM with an address on a
 * domain verified in Resend, e.g. "צ׳בק ישראל <studio@example.com>". Without them nothing is sent.
 */
export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends the emails in batches of 100. Returns how many were accepted. */
export async function sendEmails(emails: Email[]): Promise<number> {
  if (!emailConfigured()) return 0;
  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((e) => ({ from: process.env.EMAIL_FROM, to: [e.to], subject: e.subject, html: e.html, text: e.text }));
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
    });
    if (res.ok) sent += batch.length;
    else console.error('Resend error', res.status, (await res.text().catch(() => '')).slice(0, 300));
  }
  return sent;
}
