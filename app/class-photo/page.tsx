'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, useConfig } from '@/lib/client';
import { classTitle, DEFAULT_COURSE, HEBREW_MONTHS, type ClassEntry, type ClassPhoto } from '@/lib/class-photo-core';
import { drawClassPhoto, shrinkPhoto } from '@/lib/class-photo-canvas';
import { useI18n, type Key } from '@/lib/i18n';
import { Page, Status, TopBar } from '@/components/ui';

const PROBLEMS: Record<string, Key> = { bad_id: 'studioErrId', no_name: 'studioErrName', bad_email: 'cpErrEmail', bad_date: 'cpErrDate', bad_photo: 'cpErrPhoto' };
const photoUrl = (e: ClassEntry) => (e.photoVersion ? `/api/admin/class-photos/entries/${e.id}/photo?v=${e.photoVersion}` : null);

function useProblem() {
  const { t } = useI18n();
  return (e: unknown) => {
    const code = (e as { code?: string })?.code;
    return code && PROBLEMS[code] ? t(PROBLEMS[code]) : e instanceof Error ? e.message : String(e);
  };
}

function MonthYear({ month, year, onMonth, onYear }: { month: number; year: string; onMonth: (m: number) => void; onYear: (y: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-3">
      <select className="field flex-1" aria-label={t('certStartMonth')} value={month} onChange={(e) => onMonth(Number(e.target.value))}>
        {HEBREW_MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <input className="field w-28" inputMode="numeric" dir="ltr" maxLength={4} aria-label={t('certStartYear')} value={year} onChange={(e) => onYear(e.target.value.replace(/\D/g, ''))} />
    </div>
  );
}

/** The teacher or the assistant teacher: name and photo. */
function TeacherRow({ classId, role, entry, onChange }: { classId: string; role: 'teacher' | 'assistant'; entry: ClassEntry | undefined; onChange: () => void }) {
  const { t } = useI18n();
  const problem = useProblem();
  const [name, setName] = useState(entry?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setName(entry?.name ?? ''), [entry?.name]);

  async function save(photo?: string) {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/class-photos/${classId}/people`, { method: 'PUT', body: JSON.stringify({ role, name, photo }) });
      onChange();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const url = entry ? photoUrl(entry) : null;
  return (
    <div className="flex gap-3">
      <button type="button" className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-card2" onClick={() => input.current?.click()} aria-label={t('cpUploadPhoto')} disabled={!name.trim()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={name} className="h-full w-full object-cover grayscale" style={{ objectPosition: '50% 30%' }} /> : <span className="text-2xl text-dim" aria-hidden>📷</span>}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="font-semibold">{t(role === 'teacher' ? 'cpTeacher' : 'cpAssistant')}</span>
        <div className="flex gap-2">
          <input className="field min-w-0 flex-1" dir="auto" maxLength={60} value={name} placeholder={role === 'assistant' ? t('cpAssistantPh') : ''} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-sm" disabled={busy || name === (entry?.name ?? '')} onClick={() => save()}>
            {t('save')}
          </button>
        </div>
        {name.trim() && (
          <button type="button" className="btn btn-sm self-start" disabled={busy} onClick={() => input.current?.click()}>
            📷 {t(url ? 'cpReplacePhoto' : 'cpUploadPhoto')}
          </button>
        )}
        {error && <p className="text-sm text-red-300">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) save(await shrinkPhoto(f));
        }}
      />
    </div>
  );
}

/** A participant: their photo and details, which the admin can fix. */
function ParticipantRow({ entry, onChange }: { entry: ClassEntry; onChange: () => void }) {
  const { t } = useI18n();
  const problem = useProblem();
  const [name, setName] = useState(entry.name);
  const [idNumber, setIdNumber] = useState(entry.idNumber);
  const [email, setEmail] = useState(entry.email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = name !== entry.name || idNumber !== entry.idNumber || email !== entry.email;
  const url = photoUrl(entry);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/class-photos/entries/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ name, idNumber, email }) });
      onChange();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!confirm(t('cpConfirmRemove').replace('{name}', entry.name))) return;
    await api(`/admin/class-photos/entries/${entry.id}`, { method: 'DELETE' }).catch((e) => setError(problem(e)));
    onChange();
  }
  return (
    <li className="card flex gap-3 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={entry.name} className="h-28 w-22 shrink-0 rounded-lg object-cover grayscale" style={{ objectPosition: '50% 30%' }} /> : <span className="h-28 w-22 shrink-0 rounded-lg bg-card2" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <input className="field py-1.5 font-bold" dir="auto" maxLength={60} aria-label={t('studioName')} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field py-1.5" dir="ltr" inputMode="numeric" maxLength={11} aria-label={t('studioId')} placeholder={t('studioId')} value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s-]/g, ''))} />
        <input className="field py-1.5" dir="ltr" type="email" maxLength={120} aria-label={t('cpEmail')} placeholder={t('cpEmail')} value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex gap-2">
          {dirty && (
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={save}>
              {t('save')}
            </button>
          )}
          <button className="btn btn-sm" disabled={busy} onClick={remove}>
            🗑 {t('cpRemove')}
          </button>
        </div>
      </div>
    </li>
  );
}

function ClassView({ id, onBack }: { id: string; onBack: () => void }) {
  const { t } = useI18n();
  const problem = useProblem();
  const [data, setData] = useState<{ class: ClassPhoto; entries: ClassEntry[] } | null>(null);
  const [error, setError] = useState('');
  const [course, setCourse] = useState('');
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState('');
  const [copied, setCopied] = useState(false);
  const [image, setImage] = useState<{ url: string; pdf: string; file: string } | null>(null);
  const [making, setMaking] = useState(false);
  // what the assistant teacher's card says: asked each time there is one
  const [monitor, setMonitor] = useState<'' | 'מוניטור' | 'מוניטורית'>('');

  const load = useCallback(() => {
    api<{ class: ClassPhoto; entries: ClassEntry[] }>(`/admin/class-photos/${id}`).then(
      (d) => {
        setData(d);
        setCourse(d.class.course);
        setMonth(d.class.month);
        setYear(String(d.class.year));
      },
      (e) => setError(problem(e))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(load, [load]);
  useEffect(
    () => () => {
      if (image) [image.url, image.pdf].forEach((u) => URL.revokeObjectURL(u));
    },
    [image]
  );

  if (!data) return <Status error={error || undefined} onRetry={load} />;
  const c = data.class;
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/join/${c.token}`;
  const message = `${t('cpShareText').replace('{title}', classTitle(c))}\n${link}`;
  const participants = data.entries.filter((e) => e.role === 'participant');
  const teacher = data.entries.find((e) => e.role === 'teacher');
  const assistant = data.entries.find((e) => e.role === 'assistant');
  const changed = course !== c.course || month !== c.month || year !== String(c.year);

  async function patch(body: Record<string, unknown>) {
    setError('');
    try {
      await api(`/admin/class-photos/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      load();
    } catch (e) {
      setError(problem(e));
    }
  }
  async function make() {
    setMaking(true);
    setError('');
    try {
      const person = (e: ClassEntry | undefined) => (e ? { name: e.name, photo: photoUrl(e) } : null);
      const out = await drawClassPhoto({ ...c, teacher: person(teacher), assistant: person(assistant), assistantTitle: monitor || undefined, participants: participants.map((p) => person(p)!) });
      setImage({ url: URL.createObjectURL(out.png), pdf: URL.createObjectURL(out.pdf), file: `תמונת מחזור - ${classTitle(c)}` });
    } catch (e) {
      setError(problem(e));
    } finally {
      setMaking(false);
    }
  }
  async function remove() {
    if (!confirm(t('cpConfirmDelete').replace('{title}', classTitle(c)))) return;
    await api(`/admin/class-photos/${id}`, { method: 'DELETE' });
    onBack();
  }

  return (
    <>
      <button className="btn btn-sm self-start" onClick={onBack}>
        {t('cpAllClasses')}
      </button>
      <h2 className="text-heading text-2xl font-bold">{classTitle(c)}</h2>

      <section className="card flex flex-col gap-3 p-4">
        <h3 className="text-brand text-lg font-bold">{t('cpLinkTitle')}</h3>
        <p className="text-dim">{t('cpLinkHint')}</p>
        <input className="field text-sm" dir="ltr" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('cpLinkTitle')} />
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-sm"
            onClick={async () => {
              await navigator.clipboard.writeText(link).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? `✓ ${t('cpCopied')}` : `🔗 ${t('cpCopy')}`}
          </button>
          <a className="btn btn-sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            💬 {t('cpWhatsApp')}
          </a>
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={c.open} onChange={(e) => patch({ open: e.target.checked })} />
          <span className="font-semibold">{t('cpOpen')}</span>
        </label>
      </section>

      <section className="card flex flex-col gap-3 p-4">
        <h3 className="text-brand text-lg font-bold">{t('cpDetails')}</h3>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('cpCourse')}</span>
          <input className="field" dir="auto" maxLength={80} value={course} onChange={(e) => setCourse(e.target.value)} />
        </label>
        <MonthYear month={month} year={year} onMonth={setMonth} onYear={setYear} />
        {changed && (
          <button className="btn btn-sm btn-primary self-start" onClick={() => patch({ course, month, year: Number(year) })}>
            {t('save')}
          </button>
        )}
        <TeacherRow classId={id} role="teacher" entry={teacher} onChange={load} />
        <TeacherRow classId={id} role="assistant" entry={assistant} onChange={load} />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-brand text-lg font-bold">{t('cpParticipants').replace('{n}', String(participants.length))}</h3>
          <button className="btn btn-sm" onClick={load}>
            ↻ {t('cpRefresh')}
          </button>
        </div>
        {participants.length === 0 ? (
          <p className="text-dim">{t('cpNoParticipants')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {participants.map((p) => (
              <ParticipantRow key={`${p.id}-${p.name}-${p.idNumber}-${p.email}`} entry={p} onChange={load} />
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p className="text-red-300" role="alert">
          {error}
        </p>
      )}

      {assistant && (
        <fieldset className="card flex flex-col gap-2 p-4">
          <legend className="font-semibold">{t('cpMonitorAsk').replace('{name}', assistant.name)}</legend>
          <div className="flex flex-wrap gap-4">
            {(['מוניטור', 'מוניטורית'] as const).map((m) => (
              <label key={m} className="flex cursor-pointer items-center gap-2">
                <input type="radio" name="monitor" className="h-5 w-5 accent-[var(--color-brand)]" checked={monitor === m} onChange={() => setMonitor(m)} />
                <span>{m}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button className="btn btn-primary flex-1" disabled={making || !participants.length || (!!assistant && !monitor)} onClick={make}>
          🖼 {making ? t('cpMaking') : t('cpMake')}
        </button>
        <Link className="btn flex-1" href={`/certificates?class=${id}`}>
          🎓 {t('cpToCertificates')}
        </Link>
      </div>
      {image && (
        <div className="flex flex-col gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={classTitle(c)} className="w-full rounded-xl border border-line" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <a className="btn btn-primary flex-1" href={image.pdf} download={`${image.file}.pdf`}>
              ⬇ {t('cpDownloadPdf')}
            </a>
            <a className="btn flex-1" href={image.url} download={`${image.file}.png`}>
              ⬇ {t('cpDownload')}
            </a>
          </div>
        </div>
      )}
      <button className="btn btn-sm mt-6 self-start text-red-300" onClick={remove}>
        🗑 {t('cpDelete')}
      </button>
    </>
  );
}

/** Admins only: a class photo (תמונת מחזור) from photos the participants send through a link. */
export default function ClassPhotoPage() {
  const { t } = useI18n();
  const config = useConfig();
  const problem = useProblem();
  const [classes, setClasses] = useState<ClassPhoto[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [course, setCourse] = useState(DEFAULT_COURSE);
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<ClassPhoto[]>('/admin/class-photos').then(setClasses, (e) => setError(problem(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (config?.admin) load();
  }, [config?.admin, load]);

  async function create() {
    setBusy(true);
    setError('');
    try {
      const c = await api<ClassPhoto>('/admin/class-photos', { method: 'POST', body: JSON.stringify({ course, month, year: Number(year) }) });
      setOpen(c.id);
      load();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }

  const bar = <TopBar title={t('toolClassPhoto')} back="/" />;
  if (!config) return <>{bar}<Status /></>;
  if (!config.admin)
    return (
      <>
        {bar}
        <p className="p-8 text-center text-xl text-dim">{t('certAdminsOnly')}</p>
      </>
    );

  return (
    <>
      {bar}
      <Page>
        {open ? (
          <ClassView
            id={open}
            onBack={() => {
              setOpen(null);
              load();
            }}
          />
        ) : (
          <>
            <section className="card flex flex-col gap-3 p-4">
              <h2 className="text-brand text-xl font-bold">{t('cpNew')}</h2>
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">{t('cpCourse')}</span>
                <input className="field" dir="auto" maxLength={80} value={course} onChange={(e) => setCourse(e.target.value)} />
              </label>
              <div className="flex flex-col gap-1.5">
                <span className="font-semibold">{t('cpMonthYear')}</span>
                <MonthYear month={month} year={year} onMonth={setMonth} onYear={setYear} />
              </div>
              <p className="text-dim">{classTitle({ course, month, year: Number(year) || 0 })}</p>
              {error && (
                <p className="text-red-300" role="alert">
                  {error}
                </p>
              )}
              <button className="btn btn-primary" disabled={busy} onClick={create}>
                {t('cpCreate')}
              </button>
            </section>
            {!classes ? (
              <Status />
            ) : (
              classes.length > 0 && (
                <section className="flex flex-col gap-3">
                  <h2 className="text-heading text-xl font-bold">{t('cpClasses')}</h2>
                  <ul className="flex flex-col gap-2">
                    {classes.map((c) => (
                      <li key={c.id}>
                        <button className="card flex w-full items-center justify-between gap-3 p-4 text-start hover:border-ink/30" onClick={() => setOpen(c.id)}>
                          <span className="font-bold">{classTitle(c)}</span>
                          <span className="shrink-0 text-dim">
                            {t('cpCount').replace('{n}', String(c.count ?? 0))}
                            {!c.open && ` · ${t('cpClosed')}`}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )}
          </>
        )}
      </Page>
    </>
  );
}
