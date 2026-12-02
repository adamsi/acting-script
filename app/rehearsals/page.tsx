'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/client';
import { useI18n } from '@/lib/i18n';
import { addDays, clock, dateOf, minutes, occursOn, slotProblem, today, weekStart, type Rehearsal } from '@/lib/rehearsal-core';
import { STUDIO_RULES } from '@/lib/studio-rules';
import { UserButton } from '@clerk/nextjs';
import { TopBar } from '@/components/ui';

// The diary is in English (buttons, days, months); only the studio rules are in Hebrew.
const FIRST_HOUR = 6;
const HOURS = 24 - FIRST_HOUR;
const HOUR_PX = 52;
const GUTTER = '2.75rem';

const fmt = (day: string, o: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
const span = (r: { start: number; end: number }) => `${clock(r.start)}–${clock(r.end)}`;

interface Form {
  id?: string;
  title: string;
  day: string;
  start: string;
  end: string;
  weekly: boolean;
  until: string;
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
        className="sheet flex max-h-[92dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl border border-line bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl"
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
  const { t } = useI18n();
  const [now, setNow] = useState(() => new Date());
  const [sel, setSel] = useState(() => today());
  const [view, setView] = useState<'day' | 'week'>('day');
  const [events, setEvents] = useState<Rehearsal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [rules, setRules] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{ r: Rehearsal; day: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    const from = Math.max(0, Math.min(start, 1440 - 60));
    setFormError('');
    setForm({ title: '', day, start: clock(from), end: clock(Math.min(from + 120, 1440)), weekly: false, until: '' });
  }

  function openEdit(r: Rehearsal) {
    setDetail(null);
    setFormError('');
    setForm({ id: r.id, title: r.title, day: r.day, start: clock(r.start), end: clock(r.end), weekly: r.weekly, until: r.until ?? '' });
  }

  async function save() {
    if (!form) return;
    const start = minutes(form.start);
    // midnight as an end time means the end of the day
    const end = form.end === '00:00' ? 1440 : minutes(form.end);
    const body = { title: form.title, day: form.day, start, end, weekly: form.weekly, until: form.weekly && form.until ? form.until : null };
    const problem = slotProblem(body);
    if (problem) return setFormError(problem);
    setBusy(true);
    setFormError('');
    try {
      await api(form.id ? `/rehearsals/${form.id}` : '/rehearsals', { method: form.id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setForm(null);
      setSel(form.day);
      load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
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
      setError(e instanceof Error ? e.message : String(e));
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
      {/* the diary is in English, so the language menu gives its place to the title */}
      <TopBar title={t('toolRehearsals')} back="/" right={<UserButton />} />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-3 p-3 pb-24 sm:p-4" dir="ltr" lang="en">
        <div>
          <button className="btn btn-sm" aria-expanded={rules} onClick={() => setRules(!rules)}>
            <span aria-hidden>📋</span> Studio rules <span aria-hidden>{rules ? '▴' : '▾'}</span>
          </button>
          {rules && (
            <div className="card mt-2 flex flex-col gap-3 p-4 text-[0.95rem] leading-relaxed" dir="rtl" lang="he" data-rules>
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
        </div>

        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate text-2xl font-bold">{fmt(sel, { month: 'long', year: 'numeric' })}</h2>
          <button className="btn btn-primary min-h-11 px-4" onClick={() => openNew(sel, Math.max(FIRST_HOUR * 60, sel === todayDay ? Math.ceil(nowMin / 60) * 60 : 18 * 60))}>
            + New
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-sm" onClick={() => setSel(todayDay)}>
            Today
          </button>
          <button className="btn btn-sm px-3" aria-label={view === 'week' ? 'Previous week' : 'Previous day'} onClick={() => setSel(addDays(sel, -step))}>
            ‹
          </button>
          <button className="btn btn-sm px-3" aria-label={view === 'week' ? 'Next week' : 'Next day'} onClick={() => setSel(addDays(sel, step))}>
            ›
          </button>
          <span className="flex-1" />
          <Segmented label="View" value={view} onChange={setView} options={[['day', 'Day'], ['week', 'Week']]} />
        </div>

        {error && (
          <p className="card border-red-400/50 p-3 text-red-300" role="alert">
            {error}{' '}
            <button className="underline" onClick={load}>
              Try again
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
                  <span className={`text-xs font-semibold uppercase ${d === todayDay ? 'text-mine' : 'text-dim'}`}>{fmt(d, { weekday: 'short' })}</span>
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
                <span key={h} className="absolute right-1.5 text-xs text-dim" style={{ top: h * HOUR_PX + 4 }}>
                  {clock((FIRST_HOUR + h) * 60)}
                </span>
              ))}
            </div>
            {shown.map((day) => (
              <div
                key={day}
                className={`relative cursor-pointer border-l border-line ${day === sel && view === 'week' ? 'bg-mine/[0.04]' : ''}`}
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
                  const name = r.user_name || 'Booked';
                  return (
                    <button
                      key={r.id}
                      className={`absolute inset-x-0.5 overflow-hidden rounded-lg px-1 py-1 text-left text-xs leading-tight sm:inset-x-1 sm:px-2 ${
                        r.mine ? 'bg-mine text-[#1a1300]' : 'border-l-4 border-other bg-[#1d3442] text-ink'
                      }`}
                      style={{ top: 12 + ((from - FIRST_HOUR * 60) / 60) * HOUR_PX + 1, height }}
                      data-event={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleting(false);
                        setDetail({ r, day });
                      }}
                    >
                      <b className={`block overflow-hidden whitespace-nowrap text-[0.8rem] ${compact ? 'sm:text-ellipsis' : 'text-ellipsis'}`} dir="auto">
                        {compact ? name.split(' ')[0] : name}
                      </b>
                      {height >= 38 && (
                        <span className="block overflow-hidden whitespace-nowrap opacity-80">
                          {r.weekly && <span aria-label="weekly">↻ </span>}
                          {compact ? <><span className="sm:hidden">{clock(r.start)}</span><span className="hidden sm:inline">{span(r)}</span></> : span(r)}
                        </span>
                      )}
                      {height >= 56 && r.title && (
                        <span className={`block overflow-hidden whitespace-nowrap opacity-80 ${compact ? 'sm:text-ellipsis' : 'text-ellipsis'}`} dir="auto">
                          {r.title}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="text-center text-sm text-dim">Tap a free hour to book the studio.</p>
      </main>

      {form && (
        <Sheet onClose={() => !busy && setForm(null)} label={form.id ? 'Edit rehearsal' : 'New rehearsal'}>
          <div dir="ltr" lang="en" className="flex flex-col gap-4">
            <h2 className="text-2xl font-bold">{form.id ? 'Edit rehearsal' : 'New rehearsal'}</h2>
            <Field label="Title (optional)">
              <input className="field" dir="auto" maxLength={80} placeholder="Scene, group or partner" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label={form.weekly ? 'First day' : 'Date'}>
              <input className="field" type="date" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </Field>
            <div className="flex gap-3">
              <Field label="Start">
                <input className="field" type="time" step={900} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </Field>
              <Field label="End">
                <input className="field" type="time" step={900} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-dim">Repeat</span>
              <Segmented label="Repeat" value={form.weekly ? 'weekly' : 'none'} onChange={(v) => setForm({ ...form, weekly: v === 'weekly' })} options={[['none', 'Does not repeat'], ['weekly', 'Every week']]} />
            </div>
            {form.weekly && (
              <Field label="Until (optional)">
                <input className="field" type="date" min={form.day} value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} />
              </Field>
            )}
            {formError && (
              <p className="text-red-300" role="alert">
                {formError}
              </p>
            )}
            <p className="text-sm text-dim">By booking you accept the studio rules.</p>
            <div className="flex gap-3">
              <button className="btn flex-1" disabled={busy} onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn btn-primary flex-1" disabled={busy} onClick={save}>
                {busy ? 'Saving…' : form.id ? 'Save' : 'Book'}
              </button>
            </div>
          </div>
        </Sheet>
      )}

      {detail && (
        <Sheet onClose={() => !busy && setDetail(null)} label="Rehearsal">
          <div dir="ltr" lang="en" className="flex flex-col gap-4">
            <div>
              <h2 className="text-2xl font-bold" dir="auto">
                {detail.r.user_name || 'Booked'}
                {detail.r.mine && <span className="ms-2 rounded-full bg-mine/20 px-2 py-0.5 align-middle text-sm text-mine">You</span>}
              </h2>
              {detail.r.title && (
                <p className="mt-1 text-lg" dir="auto">
                  {detail.r.title}
                </p>
              )}
              <p className="mt-2 text-dim">
                {fmt(detail.day, { weekday: 'long', day: 'numeric', month: 'long' })} · {span(detail.r)}
              </p>
              {detail.r.weekly && <p className="text-dim">↻ Every week{detail.r.until ? ` until ${fmt(detail.r.until, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</p>}
            </div>
            {deleting ? (
              <div className="flex flex-col gap-2">
                <p className="font-semibold">{detail.r.weekly ? 'Delete which rehearsals?' : 'Delete this rehearsal?'}</p>
                {detail.r.weekly ? (
                  <>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('one')}>
                      Only this day
                    </button>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('following')}>
                      This and following
                    </button>
                    <button className="btn btn-danger" disabled={busy} onClick={() => remove('all')}>
                      All of them
                    </button>
                  </>
                ) : (
                  <button className="btn btn-danger" disabled={busy} onClick={() => remove('all')}>
                    Delete
                  </button>
                )}
                <button className="btn" disabled={busy} onClick={() => setDeleting(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                {detail.r.can_edit && (
                  <>
                    <button className="btn flex-1" onClick={() => openEdit(detail.r)}>
                      Edit
                    </button>
                    <button className="btn btn-danger flex-1" onClick={() => setDeleting(true)}>
                      Delete
                    </button>
                  </>
                )}
                <button className="btn flex-1" onClick={() => setDetail(null)}>
                  Close
                </button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
