'use client';
import { FeedbackFooter } from '@/components/Feedback';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { api, useConfig } from '@/lib/client';
import { useI18n, type Key } from '@/lib/i18n';
import { addDays, clock, dateOf, occursOn, slotProblem, today, weekStart, type Rehearsal } from '@/lib/rehearsal-core';
import { STUDIO_RULES } from '@/lib/studio-rules';
import Select from '@/components/Select';
import { TopBar } from '@/components/ui';

const FIRST_HOUR = 6;
const HOURS = 24 - FIRST_HOUR;
const HOUR_PX = 52;
const GUTTER = '2.6rem';

const span = (r: { start: number; end: number }) => `${clock(r.start)}–${clock(r.end)}`;
/** Hours read left to right in Hebrew too ("18:00–20:00"). */
const Time = ({ children }: { children: string }) => <span dir="ltr">{children}</span>;

const PROBLEMS: Record<string, Key> = {
  bad_date: 'calErrDate',
  bad_time: 'calErrTime',
  bad_order: 'calErrOrder',
  bad_until: 'calErrUntil',
  forbidden: 'calErrForbidden',
  not_found: 'calErrGone',
  not_accepted: 'calErrAccept',
  agreement_required: 'calErrAgreement',
};

/** The picture of the person who booked; their initial when the account has none. */
function Avatar({ r, size }: { r: Pick<Rehearsal, 'user_name' | 'user_image'>; size: number }) {
  const box = { width: size, height: size, fontSize: size * 0.5 };
  return r.user_image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={r.user_image} alt="" style={box} className="shrink-0 rounded-full bg-card2 object-cover" referrerPolicy="no-referrer" />
  ) : (
    <span style={box} className="flex shrink-0 items-center justify-center rounded-full bg-ink/15 font-bold" aria-hidden>
      {(r.user_name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

interface Form {
  id?: string;
  title: string;
  day: string;
  /** minutes from midnight */
  start: number;
  end: number;
  weekly: boolean;
  until: string;
  /** a new booking needs the studio rules ticked as read and accepted */
  accepted: boolean;
}

/** The hours offered for a rehearsal: every quarter of an hour of the studio's day (plus the booking's own, if it is another). */
function timeOptions(from: number, to: number, own: number) {
  const list: number[] = [];
  for (let m = from; m <= to; m += 15) list.push(m);
  if (!list.includes(own)) list.push(own);
  return list.sort((x, y) => x - y).map((m) => ({ value: String(m), label: m === 1440 ? '24:00' : clock(m) }));
}

/** Drawn, so no browser or font can flip it in a right-to-left page. */
function Chevron({ to }: { to: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden data-chevron={to}>
      <path d={to === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        aria-label={label}
        className="sheet flex max-h-[92dvh] w-full min-w-0 flex-col gap-4 overflow-y-auto overflow-x-hidden rounded-t-3xl border border-line bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto -mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-sm font-semibold text-dim">{label}</span>
      {children}
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex rounded-xl border border-line p-1" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          className={`min-h-9 flex-1 whitespace-nowrap rounded-lg px-3 text-[0.95rem] font-semibold ${value === v ? 'bg-mine text-[#1a1300]' : 'text-dim'}`}
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export default function Rehearsals() {
  const { t, lang } = useI18n();
  const rtl = lang === 'he';
  const fmt = (day: string, o: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString(rtl ? 'he-IL' : 'en-US', { ...o, timeZone: 'UTC' });
  /** What went wrong, in the user's language. */
  const problemText = (e: unknown): string => {
    const { code, data } = (e ?? {}) as { code?: string; data?: { day?: string; start?: number; end?: number; by?: string } };
    if (code === 'taken' && data?.day)
      return t('calErrTaken')
        .replace('{day}', fmt(data.day, { weekday: 'long', day: 'numeric', month: 'long' }))
        .replace('{time}', `\u2066${span({ start: data.start ?? 0, end: data.end ?? 0 })}\u2069`)
        .replace('{by}', data.by ? ` (${data.by})` : '');
    if (code && PROBLEMS[code]) return t(PROBLEMS[code]);
    return e instanceof Error ? e.message : String(e);
  };
  const [now, setNow] = useState(() => new Date());
  const [sel, setSel] = useState(() => today());
  const [view, setView] = useState<'day' | 'week'>('day');
  const [events, setEvents] = useState<Rehearsal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [rules, setRules] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [formRules, setFormRules] = useState(false);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{ r: Rehearsal; day: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const config = useConfig();
  /** the participation agreement's week is over and it is not signed: no new bookings */
  const locked = !!config?.agreement?.blocked && !config.admin;
  const [lockNote, setLockNote] = useState(false);

  const week = weekStart(sel);
  const todayDay = today(now);

  // A whole week fits on a wide screen; a phone starts with one day.
  useEffect(() => {
    if (window.matchMedia('(min-width: 640px)').matches) setView('week');
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(() => {
    setError('');
    api<Rehearsal[]>(`/rehearsals?from=${week}&to=${addDays(week, 6)}`).then(
      (list) => {
        setEvents(list);
        setLoaded(true);
      },
      (e) => setError(e.message)
    );
  }, [week]);
  useEffect(load, [load]);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const shown = view === 'week' ? weekDays : [sel];
  const on = (day: string) => events.filter((r) => occursOn(r, day));

  function openNew(day: string, start: number) {
    if (locked) return setLockNote(true);
    const from = Math.max(FIRST_HOUR * 60, Math.min(start, 1440 - 60));
    setFormError('');
    setForm({ title: '', day, start: from, end: Math.min(from + 120, 1440), weekly: false, until: '', accepted: false });
  }

  function openEdit(r: Rehearsal) {
    setDetail(null);
    setFormError('');
    setForm({ id: r.id, title: r.title, day: r.day, start: r.start, end: r.end, weekly: r.weekly, until: r.until ?? '', accepted: true });
  }

  async function save() {
    if (!form) return;
    const body = { title: form.title, day: form.day, start: form.start, end: form.end, weekly: form.weekly, until: form.weekly && form.until ? form.until : null, accepted: form.accepted };
    const problem = slotProblem(body);
    if (problem) return setFormError(t(PROBLEMS[problem]));
    if (!form.accepted) return setFormError(t('calErrAccept'));
    setBusy(true);
    setFormError('');
    try {
      await api(form.id ? `/rehearsals/${form.id}` : '/rehearsals', { method: form.id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setForm(null);
      setSel(form.day);
      load();
    } catch (e) {
      setFormError(problemText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(scope: 'one' | 'following' | 'all') {
    if (!detail) return;
    setBusy(true);
    try {
      await api(`/rehearsals/${detail.r.id}?scope=${scope}&day=${detail.day}`, { method: 'DELETE' });
      setDetail(null);
      load();
    } catch (e) {
      setError(problemText(e));
      setDetail(null);
    } finally {
      setBusy(false);
    }
  }

  const step = view === 'week' ? 7 : 1;
  const cols = { gridTemplateColumns: `${GUTTER} repeat(${shown.length}, minmax(0, 1fr))` };
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <>
      <TopBar title={t('toolRehearsals')} back="/" />
      <main className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-3 p-3 pb-24 sm:p-4">
        {locked && (
          <div className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${lockNote ? 'border-2 border-brand' : 'border-brand/40'}`} role="status">
            <span className="font-semibold">🔒 {t('calErrAgreement')}</span>
            <Link href="/agreement" className="btn btn-primary btn-sm">
              {t('agrSignNow')}
            </Link>
          </div>
        )}
        <div>
          <button className="btn btn-sm" aria-expanded={rules} onClick={() => setRules(!rules)}>
            <span aria-hidden>📋</span> {t('calRules')} <span aria-hidden>{rules ? '▴' : '▾'}</span>
          </button>
        </div>
        {rules && (
          <div className="card flex flex-col gap-3 p-4 text-[0.95rem] leading-relaxed" dir="rtl" lang="he" data-rules>
            {STUDIO_RULES.map((p, i) =>
              typeof p === 'string' ? (
                <p key={i}>{p}</p>
              ) : (
                <ol key={i} className="flex list-decimal flex-col gap-1.5 ps-6">
                  {p.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              )
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate text-2xl font-bold">{fmt(sel, { month: 'long', year: 'numeric' })}</h2>
          <button className="btn btn-primary min-h-11 px-4" data-new onClick={() => openNew(sel, sel === todayDay ? Math.ceil(nowMin / 60) * 60 : 18 * 60)}>
            + {t('calNewShort')}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-sm" onClick={() => setSel(todayDay)}>
            {t('calToday')}
          </button>
          {/* Earlier days are where reading starts: on the right in Hebrew, so "previous" points right and "next" points left. */}
          <button className="btn btn-sm px-2.5" data-nav="prev" aria-label={t(view === 'week' ? 'calPrevWeek' : 'calPrevDay')} onClick={() => setSel(addDays(sel, -step))}>
            <Chevron to={rtl ? 'right' : 'left'} />
          </button>
          <button className="btn btn-sm px-2.5" data-nav="next" aria-label={t(view === 'week' ? 'calNextWeek' : 'calNextDay')} onClick={() => setSel(addDays(sel, step))}>
            <Chevron to={rtl ? 'left' : 'right'} />
          </button>
          <span className="flex-1" />
          <Segmented label={t('calView')} value={view} onChange={setView} options={[['day', t('calDay')], ['week', t('calWeek')]]} />
        </div>

        {error && (
          <p className="card border-red-400/50 p-3 text-red-300" role="alert">
            {error}{' '}
            <button className="underline" onClick={load}>
              {t('retry')}
            </button>
          </p>
        )}

        <div className="card overflow-hidden">
          {/* the days of the week: pick a day; in the week view they head the columns */}
          <div className="grid border-b border-line py-2" style={{ gridTemplateColumns: `${view === 'week' ? GUTTER : '0'} repeat(7, minmax(0, 1fr))` }}>
            <span />
            {weekDays.map((d) => {
              const picked = d === sel;
              return (
                <button key={d} className="flex flex-col items-center gap-0.5" aria-pressed={picked} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => setSel(d)}>
                  <span className={`text-xs font-semibold uppercase ${d === todayDay ? 'text-mine' : 'text-dim'}`}>{fmt(d, { weekday: rtl ? 'narrow' : 'short' })}</span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold ${picked ? 'bg-mine text-[#1a1300]' : d === todayDay ? 'text-mine ring-1 ring-mine' : ''}`}>
                    {Number(d.slice(8))}
                  </span>
                  <span className={`h-1.5 w-1.5 rounded-full ${on(d).length ? (picked ? 'bg-mine' : 'bg-other') : ''}`} />
                </button>
              );
            })}
          </div>
          {view === 'day' && <p className="border-b border-line px-4 py-2 font-semibold">{fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</p>}

          <div className="relative grid" style={{ ...cols, height: HOURS * HOUR_PX + 12 }} data-grid data-loaded={loaded}>
            <div className="relative">
              {Array.from({ length: HOURS }, (_, h) => (
                <span key={h} className="absolute end-1.5 text-xs text-dim" dir="ltr" style={{ top: h * HOUR_PX + 4 }}>
                  {clock((FIRST_HOUR + h) * 60)}
                </span>
              ))}
            </div>
            {shown.map((day) => (
              <div
                key={day}
                className={`relative cursor-pointer border-s border-line ${day === sel && view === 'week' ? 'bg-mine/[0.04]' : ''}`}
                style={{ backgroundImage: `repeating-linear-gradient(to bottom, var(--color-line) 0 1px, transparent 1px ${HOUR_PX}px)`, backgroundPositionY: 12 }}
                data-day={day}
                onClick={(e) => {
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top - 12;
                  openNew(day, FIRST_HOUR * 60 + Math.floor(Math.max(0, y) / (HOUR_PX / 2)) * 30);
                }}
              >
                {day === todayDay && nowMin >= FIRST_HOUR * 60 && (
                  <span className="pointer-events-none absolute inset-x-0 z-[1] border-t-2 border-red-400" style={{ top: 12 + ((nowMin - FIRST_HOUR * 60) / 60) * HOUR_PX }} aria-hidden />
                )}
                {on(day).map((r) => {
                  const from = Math.max(r.start, FIRST_HOUR * 60);
                  const height = Math.max(((r.end - from) / 60) * HOUR_PX - 2, 22);
                  // Seven columns on a phone are narrow: first name and start time only, cut without dots.
                  const compact = view === 'week';
                  const name = r.user_name || t('calBooked');
                  return (
                    <button
                      key={r.id}
                      className={`absolute inset-x-0.5 overflow-hidden rounded-lg py-1 text-start leading-tight sm:inset-x-1 sm:px-2 sm:text-xs ${
                        compact ? 'px-0.5 text-[0.68rem]' : 'px-2.5 text-[0.82rem]'
                      } ${r.mine ? 'bg-mine text-[#1a1300]' : r.id.startsWith('meeting-') ? 'border-s-[3px] border-brand bg-brand/10 text-ink' : 'border-s-[3px] border-other bg-other-tint text-ink'}`}
                      aria-label={`${name}, ${span(r)}${r.title ? `, ${r.title}` : ''}`}
                      style={{ top: 12 + ((from - FIRST_HOUR * 60) / 60) * HOUR_PX + 1, height }}
                      data-event={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleting(false);
                        setDetail({ r, day });
                      }}
                    >
                      {/* who booked: picture and name. In a narrow week column the picture sits above the first name. */}
                      <span className={`flex gap-1 ${compact ? 'flex-col sm:flex-row sm:items-center' : 'items-center gap-1.5'}`}>
                        {height >= (compact ? 56 : 30) && (
                          <span className="flex items-center gap-1">
                            <Avatar r={r} size={compact ? 18 : 20} />
                            {compact && r.weekly && <span className="sm:hidden" aria-hidden>↻</span>}
                          </span>
                        )}
                        <b className={`block min-w-0 overflow-hidden whitespace-nowrap ${compact ? 'sm:text-ellipsis' : 'text-ellipsis text-[0.95rem]'}`}>
                          {compact ? name.split(' ')[0] : name}
                        </b>
                      </span>
                      {height >= 38 && (
                        <span className="block overflow-hidden whitespace-nowrap opacity-80">
                          {compact ? (
                            <>
                              <span className="sm:hidden"><Time>{clock(r.start)}</Time></span>
                              <span className="hidden sm:inline">{r.weekly && <span aria-hidden>↻ </span>}<Time>{span(r)}</Time></span>
                            </>
                          ) : (
                            <>{r.weekly && <span aria-hidden>↻ </span>}<Time>{span(r)}</Time></>
                          )}
                        </span>
                      )}
                      {height >= 56 && r.title && (
                        <span className={`overflow-hidden whitespace-nowrap text-ellipsis opacity-80 ${compact ? 'hidden sm:block' : 'block'}`}>
                          <bdi>{r.title}</bdi>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="text-center text-sm text-dim">{t('calHint')}</p>
        <FeedbackFooter />
      </main>

      {form && (
        <Sheet onClose={() => !busy && setForm(null)} label={t(form.id ? 'calEditTitle' : 'calNew')}>
          <div className="flex min-w-0 flex-col gap-4">
            <h2 className="text-2xl font-bold">{t(form.id ? 'calEditTitle' : 'calNew')}</h2>
            <Field label={t('calTitle')}>
              <input className="field" dir="auto" maxLength={80} placeholder={t('calTitlePh')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label={t(form.weekly ? 'calFirstDay' : 'calDate')}>
              <input className="field" type="date" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </Field>
            <div className="flex gap-3">
              <Field label={t('calStart')}>
                <Select
                  className="w-full min-w-0"
                  label={t('calStart')}
                  value={String(form.start)}
                  options={timeOptions(FIRST_HOUR * 60, 1440 - 15, form.start)}
                  // the end keeps its distance from the start
                  onChange={(v) => setForm({ ...form, start: Number(v), end: Math.min(1440, Number(v) + Math.max(15, form.end - form.start)) })}
                />
              </Field>
              <Field label={t('calEnd')}>
                <Select
                  className="w-full min-w-0"
                  label={t('calEnd')}
                  value={String(form.end)}
                  options={timeOptions(form.start + 15, 1440, form.end).filter((o) => Number(o.value) > form.start)}
                  onChange={(v) => setForm({ ...form, end: Number(v) })}
                />
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-dim">{t('calRepeat')}</span>
              <Segmented label={t('calRepeat')} value={form.weekly ? 'weekly' : 'none'} onChange={(v) => setForm({ ...form, weekly: v === 'weekly' })} options={[['none', t('calNoRepeat')], ['weekly', t('calWeekly')]]} />
            </div>
            {form.weekly && (
              <Field label={t('calUntil')}>
                <input className="field" type="date" min={form.day} value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} />
              </Field>
            )}
            {formError && (
              <p className="text-red-300" role="alert">
                {formError}
              </p>
            )}
            {form.id ? (
              <p className="text-sm text-dim">{t('calAccept')}</p>
            ) : (
              <div className="flex flex-col gap-2 rounded-xl border border-line p-3" data-accept>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-mine" checked={form.accepted} onChange={(e) => setForm({ ...form, accepted: e.target.checked })} />
                  <span className="text-[0.95rem] font-semibold">{t('calAcceptBox')}</span>
                </label>
                <button type="button" className="self-start text-sm text-dim underline" aria-expanded={formRules} onClick={() => setFormRules(!formRules)}>
                  {t('calRules')} {formRules ? '▴' : '▾'}
                </button>
                {formRules && (
                  <div className="flex flex-col gap-2 text-sm leading-relaxed" dir="rtl" lang="he">
                    {STUDIO_RULES.map((p, i) =>
                      typeof p === 'string' ? (
                        <p key={i}>{p}</p>
                      ) : (
                        <ol key={i} className="flex list-decimal flex-col gap-1 ps-6">
                          {p.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ol>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-3">
              <button className="btn flex-1" disabled={busy} onClick={() => setForm(null)}>
                {t('calCancel')}
              </button>
              <button className="btn btn-primary flex-1" disabled={busy || !form.accepted} onClick={save}>
                {busy ? t('saving') : form.id ? t('save') : t('calBook')}
              </button>
            </div>
          </div>
        </Sheet>
      )}

      {detail && (
        <Sheet onClose={() => !busy && setDetail(null)} label={detail.r.user_name || t('calBooked')}>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar r={detail.r} size={56} />
              <div className="min-w-0">
                <h2 className="text-2xl font-bold leading-tight">
                  {detail.r.user_name || t('calBooked')}
                  {detail.r.mine && <span className="ms-2 rounded-full bg-mine/20 px-2 py-0.5 align-middle text-sm text-mine">{t('calYou')}</span>}
                </h2>
                {detail.r.title && (
                  <p className="mt-0.5 text-lg" dir="auto">
                    {detail.r.title}
                  </p>
                )}
              </div>
            </div>
            <div className="text-dim">
              <p>
                {fmt(detail.day, { weekday: 'long', day: 'numeric', month: 'long' })} · <Time>{span(detail.r)}</Time>
              </p>
              {detail.r.weekly && (
                <p>
                  ↻ {t('calWeekly')}
                  {detail.r.until ? ` ${t('calUntilDate')} ${fmt(detail.r.until, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                </p>
              )}
            </div>
            {deleting ? (
              <div className="flex flex-col gap-2">
                <p className="font-semibold">{t(detail.r.weekly ? 'calDeleteWhich' : 'calDeleteOne')}</p>
                {detail.r.weekly ? (
                  <>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('one')}>
                      {t('calOnlyThis')}
                    </button>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('following')}>
                      {t('calFollowing')}
                    </button>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('all')}>
                      {t('calAll')}
                    </button>
                  </>
                ) : (
                  <button className="btn btn-danger" disabled={busy} onClick={() => remove('all')}>
                    {t('delete')}
                  </button>
                )}
                <button className="btn" disabled={busy} onClick={() => setDeleting(false)}>
                  {t('calCancel')}
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                {detail.r.can_edit && (
                  <>
                    <button className="btn flex-1" onClick={() => openEdit(detail.r)}>
                      {t('edit')}
                    </button>
                    <button className="btn btn-danger flex-1" onClick={() => setDeleting(true)}>
                      {t('delete')}
                    </button>
                  </>
                )}
                <button className="btn flex-1" onClick={() => setDetail(null)}>
                  {t('calClose')}
                </button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
