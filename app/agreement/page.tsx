'use client';
import { useAuth, useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AGREEMENT, AGREEMENT_TITLE, agreementYear, type AgreementStatus } from '@/lib/agreement-text';
import { validEmail } from '@/lib/class-photo-core';
import { api, useConfig } from '@/lib/client';
import { useI18n } from '@/lib/i18n';
import { israeliId } from '@/lib/israeli-id';
import type { SignedAgreement, UnsignedUser } from '@/lib/agreements';
import SignaturePad, { type SignaturePadHandle } from '@/components/SignaturePad';
import { Page, Status, TopBar } from '@/components/ui';

const ERRORS: Record<string, string> = {
  not_accepted: 'יש לסמן שקראת את ההסכם ושהוא מקובל עליך.',
  no_name: 'כתבו שם מלא.',
  bad_id: 'מספר ת״ז אינו תקין. כתבו 9 ספרות כולל ספרת ביקורת.',
  bad_phone: 'כתבו מספר טלפון.',
  no_address: 'כתבו כתובת.',
  bad_email: 'כתובת המייל אינה תקינה.',
  no_signature: 'חתמו בתיבת החתימה.',
};
const problem = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  return (code && ERRORS[code]) || (e instanceof Error ? e.message : String(e));
};
const when = (iso: string) => new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });

function AgreementText() {
  return (
    <div className="flex flex-col gap-4 text-[1.02rem] leading-relaxed" dir="rtl" lang="he">
      {AGREEMENT.map((s, i) => (
        <section key={i} className="flex flex-col gap-2">
          {s.heading && <h3 className="text-brand text-lg font-bold">{s.heading}</h3>}
          {s.paragraphs.map((p) => (
            <p key={p} className={/^\d+\.\d+\.\d+/.test(p) ? 'ps-6' : ''}>
              {p}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-semibold">{label}</span>
      {children}
    </label>
  );
}

/** Admins: who signed this year (with details and signatures) and who has not, with their deadlines. */
function Report() {
  const [data, setData] = useState<{ year: number; signed: SignedAgreement[]; unsigned: UnsignedUser[] } | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    api<typeof data>('/admin/agreements').then(setData, (e) => setError(problem(e)));
  }, []);
  if (!data) return <Status error={error || undefined} />;
  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="text-heading text-xl font-bold">
          חתמו בשנת {data.year} ({data.signed.length})
        </h2>
        {data.signed.length === 0 && <p className="text-dim">עדיין אף אחד לא חתם השנה.</p>}
        <ul className="flex flex-col gap-2">
          {data.signed.map((s) => (
            <li key={s.id} className="card flex flex-col gap-1 p-4">
              <button className="flex items-baseline justify-between gap-3 text-start" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                <span className="text-lg font-bold">{s.name}</span>
                <span className="shrink-0 text-sm text-dim">{when(s.signedAt)}</span>
              </button>
              {open === s.id && (
                <div className="flex flex-col gap-1 pt-1">
                  <span>
                    ת״ז: <span dir="ltr">{s.idNumber}</span>
                  </span>
                  <span>
                    טלפון: <span dir="ltr">{s.phone}</span>
                  </span>
                  <span>כתובת: {s.address}</span>
                  <span>
                    מייל: <span dir="ltr">{s.email}</span>
                  </span>
                  {s.signature && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.signature} alt={`החתימה של ${s.name}`} className="mt-1 h-24 w-auto self-start rounded-xl border border-line bg-white p-1" />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-heading text-xl font-bold">עדיין לא חתמו ({data.unsigned.length})</h2>
        <ul className="flex flex-col gap-2">
          {data.unsigned.map((u) => (
            <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="flex min-w-0 flex-col">
                <span className="font-bold">{u.name || u.email}</span>
                {u.name && (
                  <span className="text-sm text-dim" dir="ltr">
                    {u.email}
                  </span>
                )}
              </span>
              <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${u.blocked ? 'bg-red-400/15 text-red-300' : 'bg-orange-400/15 text-orange-300'}`}>
                {u.blocked ? 'חסום לחזרות' : `עד ${dateOnly(u.deadline)}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The participation agreement: read, fill in, sign. Once a year. */
export default function Agreement() {
  const { t } = useI18n();
  const { user } = useUser();
  const { userId } = useAuth();
  const config = useConfig();
  const [data, setData] = useState<{ status: AgreementStatus; signed: SignedAgreement | null } | null>(null);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<'sign' | 'report'>('sign');
  const [name, setName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [signed, setSigned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showText, setShowText] = useState(false);
  const pad = useRef<SignaturePadHandle>(null);
  const onSigned = useCallback((s: boolean) => setSigned(s), []);

  const load = useCallback(() => {
    api<NonNullable<typeof data>>('/agreement').then(setData, (e) => setLoadError(problem(e)));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (!user) return;
    setName((n) => n || user.fullName || '');
    setEmail((m) => m || user.primaryEmailAddress?.emailAddress || '');
    setPhone((p) => p || user.primaryPhoneNumber?.phoneNumber || '');
  }, [user]);

  async function sign() {
    setError('');
    const signature = pad.current?.toDataURL();
    if (!accepted) return setError(ERRORS.not_accepted);
    if (name.trim().length < 2) return setError(ERRORS.no_name);
    if (!israeliId(idNumber)) return setError(ERRORS.bad_id);
    if (phone.replace(/\D/g, '').length < 8) return setError(ERRORS.bad_phone);
    if (address.trim().length < 3) return setError(ERRORS.no_address);
    if (!validEmail(email.trim())) return setError(ERRORS.bad_email);
    if (!signature) return setError(ERRORS.no_signature);
    setBusy(true);
    try {
      await api('/agreement', { method: 'POST', body: JSON.stringify({ name, idNumber, phone, address, email: email.trim(), signature, accepted }) });
      // the app was told this account had not signed: start fresh so the lock and the strip go away
      try {
        if (userId) localStorage.removeItem(`config:${userId}`);
      } catch {}
      window.location.href = '/agreement';
    } catch (e) {
      setError(problem(e));
      setBusy(false);
    }
  }

  const bar = <TopBar title={t('toolAgreement')} back="/" />;
  if (!data) return <>{bar}<Status error={loadError || undefined} onRetry={load} /></>;
  const year = agreementYear();

  return (
    <>
      {bar}
      <Page>
        <div className="flex flex-col items-center gap-3 pt-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-20 w-auto rounded-xl shadow-lg shadow-black/20" />
          <h2 className="text-brand text-2xl font-bold">{AGREEMENT_TITLE}</h2>
          <p className="-mt-2 text-lg font-bold text-dim">לשנת {data.signed?.year ?? year}</p>
        </div>

        {config?.admin && (
          <div className="flex rounded-2xl border border-line p-1" role="tablist">
            {(['sign', 'report'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-11 flex-1 rounded-xl px-2 font-bold ${tab === k ? 'bg-brand text-white dark:text-[#1a0008]' : 'text-dim'}`}>
                {k === 'sign' ? 'ההסכם' : 'מי חתם'}
              </button>
            ))}
          </div>
        )}

        {config?.admin && tab === 'report' ? (
          <Report />
        ) : data.signed ? (
          <>
            <div className="card flex flex-col items-center gap-2 border-emerald-400/50 p-6 text-center" role="status">
              <span className="text-5xl text-emerald-300" aria-hidden>
                ✓
              </span>
              <p className="text-xl font-bold">ההסכם לשנת {data.signed.year} נחתם</p>
              <p className="text-dim">
                {data.signed.name} · {when(data.signed.signedAt)}
              </p>
              <p className="text-sm text-dim">לקראת שנת {data.signed.year + 1} תתבקש/י לחתום שוב.</p>
            </div>
            <button className="btn btn-sm self-start" aria-expanded={showText} onClick={() => setShowText(!showText)}>
              {showText ? 'הסתרת ההסכם ▴' : 'הצגת ההסכם ▾'}
            </button>
            {showText && (
              <div className="card p-5">
                <AgreementText />
              </div>
            )}
          </>
        ) : (
          <>
            <p className={`card p-4 font-semibold ${data.status.blocked ? 'border-red-400/50 text-red-300' : 'border-brand/40'}`}>
              {data.status.blocked
                ? 'קביעת חזרות בסטודיו חסומה עד לחתימה על ההסכם.'
                : `יש לחתום על ההסכם עד ${dateOnly(data.status.deadline)}. אחרי התאריך הזה לא תוכלו לקבוע חזרות בסטודיו עד החתימה.`}{' '}
              ההסכם נחתם פעם בשנה (לשנת {year}).
            </p>
            <div className="card p-5">
              <AgreementText />
            </div>
            <Field label="שם מלא">
              <input className="field" dir="auto" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
            <Field label="תעודת זהות">
              <input className="field" dir="ltr" inputMode="numeric" maxLength={11} value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s-]/g, ''))} aria-invalid={idNumber.length >= 9 && !israeliId(idNumber)} />
            </Field>
            <Field label="מספר טלפון">
              <input className="field" dir="ltr" type="tel" inputMode="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
            </Field>
            <Field label="כתובת">
              <input className="field" dir="auto" maxLength={160} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
            </Field>
            <Field label="מייל">
              <input className="field" dir="ltr" type="email" inputMode="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <p>
              תאריך: <span className="font-semibold">{dateOnly(new Date().toISOString())}</span>
            </p>
            <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${accepted ? 'border-brand bg-brand/10' : 'border-line bg-card'}`}>
              <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span className="text-lg font-semibold leading-snug">קראתי את הסכם ההשתתפות, הוא מובן לי ואני מסכים/ה לכל תנאיו.</span>
            </label>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">חתימה</span>
                <button type="button" className="btn btn-sm" onClick={() => pad.current?.clear()} disabled={!signed}>
                  ניקוי
                </button>
              </div>
              <SignaturePad ref={pad} onChange={onSigned} label="חתימה" />
            </div>
            {error && (
              <p className="text-red-300" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary text-xl" disabled={busy} onClick={sign}>
              {busy ? 'שומר…' : 'חתימה על ההסכם'}
            </button>
          </>
        )}
      </Page>
    </>
  );
}
