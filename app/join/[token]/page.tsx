'use client';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { classTitle, validEmail, type JoinInfo } from '@/lib/class-photo-core';
import { shrinkPhoto } from '@/lib/class-photo-canvas';
import { israeliId } from '@/lib/israeli-id';
import { ThemeToggle } from '@/components/ThemeToggle';

const ERRORS: Record<string, string> = {
  no_name: 'כתבו שם מלא.',
  bad_id: 'מספר ת״ז אינו תקין. כתבו 9 ספרות כולל ספרת ביקורת.',
  bad_email: 'כתובת המייל אינה תקינה.',
  bad_photo: 'בחרו תמונה.',
  not_accepted: 'צריך לסמן שאתם מסכימים להופיע בתמונת המחזור.',
  closed: 'ההרשמה לתמונת המחזור הזאת נסגרה.',
  full: 'המחזור הזה מלא.',
  not_found: 'הקישור אינו תקין. בקשו מהסטודיו קישור חדש.',
};

/** The link participants get: they send their photo, name, ID number and email for the class photo and the certificates. */
export default function Join() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<JoinInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [email, setEmail] = useState('');
  const [photo, setPhoto] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<null | { updated: boolean }>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/join/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(ERRORS[body.code] ?? body.error ?? 'שגיאה');
        setInfo(body);
      })
      .catch((e) => setLoadError(e.message));
  }, [token]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError('');
    try {
      setPhoto(await shrinkPhoto(file));
    } catch {
      setError('לא הצלחנו לקרוא את התמונה. נסו תמונה אחרת (JPG או PNG).');
    }
  }

  async function send() {
    setError('');
    if (name.trim().length < 2) return setError(ERRORS.no_name);
    if (!israeliId(idNumber)) return setError(ERRORS.bad_id);
    if (!validEmail(email.trim())) return setError(ERRORS.bad_email);
    if (!photo) return setError(ERRORS.bad_photo);
    if (!accepted) return setError(ERRORS.not_accepted);
    setBusy(true);
    try {
      const r = await fetch(`/api/join/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, idNumber, email: email.trim(), photo, accepted }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(ERRORS[body.code] ?? body.error ?? `שגיאה (${r.status})`);
      setSent(body);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div dir="rtl" lang="he" className="min-h-dvh">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-12 w-auto rounded-lg" />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4 pb-24">
        {loadError ? (
          <p className="p-8 text-center text-xl text-red-300" role="alert">
            {loadError}
          </p>
        ) : !info ? (
          <p className="p-8 text-center text-xl text-dim">טוען…</p>
        ) : (
          <>
            <div className="flex flex-col gap-1 pt-2 text-center">
              <h1 className="text-brand text-2xl font-bold">תמונת מחזור</h1>
              <p className="text-xl font-semibold">{classTitle(info)}</p>
            </div>
            {sent ? (
              <div className="card flex flex-col items-center gap-3 p-6 text-center" role="status">
                <span className="text-5xl" aria-hidden>
                  ✓
                </span>
                <p className="text-xl font-bold">{sent.updated ? 'הפרטים עודכנו. תודה!' : 'הפרטים התקבלו. תודה!'}</p>
                <p className="text-dim">התמונה והשם יופיעו בתמונת המחזור, והפרטים ישמשו להכנת תעודת הסיום.</p>
                <button className="btn mt-2" onClick={() => setSent(null)}>
                  לתקן את הפרטים
                </button>
              </div>
            ) : !info.open ? (
              <p className="card p-6 text-center text-lg">{ERRORS.closed}</p>
            ) : (
              <>
                <p className="text-dim">מלאו את הפרטים והעלו תמונה. התמונה תופיע בשחור לבן בתמונת המחזור, עם השם שתכתבו כאן.</p>
                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    className="flex h-60 w-48 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-card text-center text-dim"
                    aria-label={photo ? 'החלפת התמונה' : 'בחירת תמונה'}
                  >
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt="התמונה שלך" className="h-full w-full object-cover grayscale" style={{ objectPosition: '50% 30%' }} />
                    ) : (
                      <span className="px-4">
                        <span className="block text-4xl" aria-hidden>
                          📷
                        </span>
                        בחירת תמונה
                      </span>
                    )}
                  </button>
                  {photo && (
                    <button type="button" className="btn btn-sm" onClick={() => input.current?.click()}>
                      החלפת התמונה
                    </button>
                  )}
                  <p className="text-sm text-dim">עדיף תמונת פנים לאורך (פורטרט) באיכות טובה.</p>
                  <input
                    ref={input}
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={(e) => {
                      pick(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold">שם מלא (כפי שיופיע בתמונה ובתעודה)</span>
                  <input className="field" dir="auto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold">מספר ת״ז</span>
                  <input
                    className="field"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={11}
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s-]/g, ''))}
                    aria-invalid={idNumber.length >= 9 && !israeliId(idNumber)}
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold">כתובת מייל</span>
                  <input className="field" dir="ltr" type="email" inputMode="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                </label>
                <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${accepted ? 'border-brand bg-brand/10' : 'border-line bg-card'}`}>
                  <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                  <span className="font-semibold leading-snug">אני מסכים/ה שהתמונה והשם שלי יופיעו בתמונת המחזור של הסטודיו.</span>
                </label>
                {error && (
                  <p className="text-red-300" role="alert">
                    {error}
                  </p>
                )}
                <button className="btn btn-primary" disabled={busy} onClick={send}>
                  {busy ? 'שולח…' : 'שליחה'}
                </button>
                <p className="text-sm text-dim">מספר הת״ז והמייל נשמרים אצל הסטודיו בלבד ולא מופיעים בתמונה.</p>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
