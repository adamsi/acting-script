'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/client';
import { errorText, useI18n } from '@/lib/i18n';
import { planSlots, planSpan, type MeetingCategory, type MeetingSlot } from '@/lib/meetings-core';
import { clock, dateOf, minutes as toMinutes, today } from '@/lib/rehearsal-core';
import { Page, Status, TopBar } from '@/components/ui';

const L = {
  title: ['פגישות אישיות', 'Personal meetings'],
  tabBook: ['קביעת פגישה', 'Book a meeting'],
  tabManage: ['ניהול', 'Manage'],
  mine: ['הפגישות שלי', 'My meetings'],
  cancel: ['ביטול הפגישה', 'Cancel the meeting'],
  confirmCancel: ['לבטל את הפגישה?', 'Cancel this meeting?'],
  minutesShort: ['{n} דק׳', '{n} min'],
  free: ['לוח הפגישות', 'The schedule'],
  takenBy: ['תפוס', 'Taken'],
  noFree: ['אין כרגע מועדים פנויים. כדאי לבדוק שוב בהמשך.', 'No free times right now. Check again later.'],
  note: ['הערה (לא חובה): על מה תרצו לעבוד?', 'A note (optional): what would you like to work on?'],
  book: ['קביעת הפגישה', 'Book this meeting'],
  booked: ['הפגישה נקבעה ✓', 'The meeting is booked ✓'],
  noCategories: ['עדיין אין סוגי פגישות (אפשר להוסיף למעלה)', 'No kinds of meetings yet (add one above)'],
  categories: ['סוגי פגישות', 'Kinds of meetings'],
  categoryName: ['שם', 'Name'],
  categoryDesc: ['תיאור קצר (לא חובה)', 'Short description (optional)'],
  categoryMinutes: ['אורך פגישה (דקות)', 'Meeting length (minutes)'],
  add: ['הוספה', 'Add'],
  save: ['שמירה', 'Save'],
  edit: ['עריכה', 'Edit'],
  remove: ['מחיקה', 'Delete'],
  confirmRemoveCategory: ['למחוק את "{name}"? מועדים שנפתחו לסוג הזה יישארו בלי סוג.', 'Delete "{name}"? Times opened for it stay, without a kind.'],
  open: ['פתיחת מועדים', 'Open times'],
  forCategory: ['סוג הפגישה', 'Kind of meeting'],
  day: ['יום', 'Day'],
  from: ['שעת התחלה', 'Start time'],
  to: ['שעת סיום', 'End time'],
  byStart: ['לפי שעת התחלה', 'By start time'],
  byEnd: ['לפי שעת סיום', 'By end time'],
  count: ['מספר פגישות במועד', 'Number of meetings'],
  startsEnds: ['מתחיל ב-{start} ומסתיים ב-{end}', 'Starts at {start}, ends at {end}'],
  badTimes: ['הפגישות לא נכנסות ביום הזה. בדקו את השעה ואת מספר הפגישות.', 'The meetings do not fit in the day. Check the time and the number of meetings.'],
  length: ['אורך כל פגישה (דקות)', 'Each meeting (minutes)'],
  breakEvery: ['הפסקה אחרי כל כמה פגישות', 'A break after every … meetings'],
  breakEveryNone: ['בלי הפסקות', 'No breaks'],
  breakMinutes: ['אורך ההפסקה (דקות)', 'Break length (minutes)'],
  weeks: ['לחזור על זה במשך כמה שבועות', 'Repeat for how many weeks'],
  weeksOne: ['רק ביום הזה', 'Only this day'],
  preview: ['{n} פגישות ביום:', '{n} meetings a day:'],
  openButton: ['פתיחת {n} מועדים', 'Open {n} times'],
  opened: ['נפתחו {created} מועדים.', '{created} times opened.'],
  skipped: [' {skipped} דולגו כי הסטודיו תפוס בזמן הזה או שהשעה עברה.', ' {skipped} were skipped: the studio is taken then, or the time has passed.'],
  schedule: ['כל המועדים', 'All times'],
  nothingYet: ['עדיין לא נפתחו מועדים.', 'No times opened yet.'],
  freeSlot: ['פנוי', 'Free'],
  cancelBooking: ['ביטול הרישום', 'Cancel the booking'],
  confirmCancelBooking: ['לבטל את הפגישה של {name}? המועד יחזור להיות פנוי.', 'Cancel {name}\'s meeting? The time becomes free again.'],
  removeSlot: ['מחיקת המועד', 'Delete the time'],
  confirmRemoveSlot: ['למחוק את המועד?', 'Delete this time?'],
  confirmRemoveBooked: ['במועד הזה רשום/ה {name}. למחוק אותו בכל זאת?', '{name} is booked for this time. Delete it anyway?'],
  inDiary: ['המועדים מופיעים ביומן החזרות של הסטודיו, והסטודיו תפוס בזמנים האלה.', 'The times show in the studio\'s rehearsal diary, and the studio is taken then.'],
  errTaken: ['מישהו אחר תפס את המועד הזה הרגע. בחרו מועד אחר.', 'Someone else just took this time. Choose another.'],
  errTooMany: ['אפשר לקבוע עד 3 פגישות עתידיות בכל פעם.', 'You can hold up to 3 upcoming meetings at a time.'],
} as const;
type LKey = keyof typeof L;

const CODES: Record<string, LKey> = { taken: 'errTaken', too_many_meetings: 'errTooMany' };

function useL() {
  const { lang, t } = useI18n();
  const l = (k: LKey, vars: Record<string, string | number> = {}) =>
    Object.entries(vars).reduce<string>((s, [key, v]) => s.replace(`{${key}}`, String(v)), L[k][lang === 'he' ? 0 : 1]);
  const problem = (e: unknown) => {
    const code = (e as { code?: string })?.code;
    return code && CODES[code] ? l(CODES[code]) : errorText(e, t);
  };
  const dayLabel = (day: string) => dateOf(day).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return { l, problem, dayLabel };
}

const span = (s: { start: number; minutes: number }) => `${clock(s.start)}–${clock(s.start + s.minutes)}`;

function byDay(slots: MeetingSlot[]) {
  const days = new Map<string, MeetingSlot[]>();
  for (const s of slots) days.set(s.day, [...(days.get(s.day) ?? []), s]);
  return [...days.entries()];
}

type Data = { admin: boolean; categories: MeetingCategory[]; slots: MeetingSlot[] };

/** Students: the free times (each with the kind of meeting the admin set) and their own meetings. */
function Book({ data, reload }: { data: Data; reload: () => void }) {
  const { l, problem, dayLabel } = useL();
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const category = (id: string | null) => data.categories.find((c) => c.id === id);
  const mine = data.slots.filter((s) => s.mine);
  const others = data.slots.filter((s) => !s.mine);

  async function book(id: string) {
    setBusy(true);
    setError('');
    try {
      await api(`/meetings/slots/${id}/book`, { method: 'POST', body: JSON.stringify({ note }) });
      setPicked(null);
      setNote('');
      setDone(l('booked'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      reload();
    } catch (e) {
      setError(problem(e));
      reload();
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id: string) {
    if (!confirm(l('confirmCancel'))) return;
    try {
      await api(`/meetings/slots/${id}/book`, { method: 'DELETE' });
      setDone('');
      reload();
    } catch (e) {
      setError(problem(e));
    }
  }

  return (
    <>
      {done && (
        <p className="card border-emerald-400/50 p-4 font-semibold text-emerald-300" role="status">
          {done}
        </p>
      )}
      {mine.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-heading text-xl font-bold">{l('mine')}</h2>
          {mine.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center justify-between gap-3 border-brand/40 p-4">
              <div className="flex flex-col">
                <span className="font-bold">{dayLabel(s.day)}</span>
                <span dir="ltr" className="self-start text-lg">
                  {span(s)}
                </span>
                {category(s.categoryId) && <span className="text-dim">{category(s.categoryId)!.name}</span>}
              </div>
              <button className="btn btn-sm" onClick={() => cancel(s.id)}>
                {l('cancel')}
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-heading text-xl font-bold">{l('free')}</h2>
        {!others.some((s) => !s.booked) && <p className="text-dim">{l('noFree')}</p>}
        {byDay(others).map(([day, slots]) => (
          <div key={day} className="flex flex-col gap-2">
            <span className="font-semibold">{dayLabel(day)}</span>
            <div className="flex flex-col gap-2">
              {slots.map((s) => {
                const c = category(s.categoryId);
                if (s.booked)
                  return (
                    <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card2 p-3">
                      <span className="flex min-w-0 flex-col">
                        <span className="font-bold">{s.bookedName}</span>
                        <span className="text-sm text-dim">
                          {l('takenBy')}
                          {c ? ` · ${c.name}` : ''}
                        </span>
                      </span>
                      <span dir="ltr" className="shrink-0 text-lg text-dim">
                        {span(s)}
                      </span>
                    </div>
                  );
                return (
                  <div key={s.id} className="flex flex-col gap-2">
                    <button
                      aria-pressed={picked === s.id}
                      onClick={() => (setPicked(picked === s.id ? null : s.id), setDone(''), setError(''))}
                      className={`card flex items-center justify-between gap-3 p-3 text-start ${picked === s.id ? 'border-2 border-brand bg-brand/10' : 'hover:border-ink/30'}`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="font-bold">{c?.name ?? l('title')}</span>
                        {c?.description && <span className="text-sm text-dim">{c.description}</span>}
                      </span>
                      <span dir="ltr" className="shrink-0 text-lg font-semibold">
                        {span(s)}
                      </span>
                    </button>
                    {picked === s.id && (
                      <div className="card flex flex-col gap-3 p-4">
                        <label className="flex flex-col gap-1.5">
                          <span className="font-semibold">{l('note')}</span>
                          <textarea className="field min-h-20" dir="auto" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
                        </label>
                        {error && (
                          <p className="text-red-300" role="alert">
                            {error}
                          </p>
                        )}
                        <button className="btn btn-primary" disabled={busy} onClick={() => book(s.id)}>
                          {l('book')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      {error && !picked && (
        <p className="text-red-300" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function CategoryRow({ c, reload }: { c: MeetingCategory; reload: () => void }) {
  const { l, problem } = useL();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const [description, setDescription] = useState(c.description);
  const [minutes, setMinutes] = useState(String(c.minutes));
  const [error, setError] = useState('');
  async function save() {
    try {
      await api(`/meetings/categories/${c.id}`, { method: 'PATCH', body: JSON.stringify({ name, description, minutes: Number(minutes) }) });
      setEditing(false);
      reload();
    } catch (e) {
      setError(problem(e));
    }
  }
  async function remove() {
    if (!confirm(l('confirmRemoveCategory', { name: c.name }))) return;
    await api(`/meetings/categories/${c.id}`, { method: 'DELETE' }).catch((e) => setError(problem(e)));
    reload();
  }
  if (!editing)
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2">
        <span>
          <span className="font-bold">{c.name}</span> <span className="text-dim">· {l('minutesShort', { n: c.minutes })}</span>
          {c.description && <span className="block text-sm text-dim">{c.description}</span>}
        </span>
        <span className="flex gap-2">
          <button className="btn btn-sm" onClick={() => setEditing(true)}>
            {l('edit')}
          </button>
          <button className="btn btn-sm" onClick={remove}>
            {l('remove')}
          </button>
        </span>
      </li>
    );
  return (
    <li className="flex flex-col gap-2 border-t border-line py-2">
      <input className="field" dir="auto" maxLength={60} aria-label={l('categoryName')} value={name} onChange={(e) => setName(e.target.value)} />
      <input className="field" dir="auto" maxLength={300} placeholder={l('categoryDesc')} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="flex items-center gap-3">
        <span>{l('categoryMinutes')}</span>
        <input className="field w-24" inputMode="numeric" dir="ltr" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
      </label>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button className="btn btn-sm btn-primary self-start" onClick={save}>
        {l('save')}
      </button>
    </li>
  );
}

/** Admins: kinds of meetings, opening times (with breaks), and every upcoming time with who booked it. */
function Manage({ data, reload }: { data: Data; reload: () => void }) {
  const { l, problem, dayLabel } = useL();
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catMinutes, setCatMinutes] = useState('45');
  const [category, setCategory] = useState(data.categories[0]?.id ?? '');
  const [day, setDay] = useState(() => today());
  const [from, setFrom] = useState('10:00');
  const [to, setTo] = useState('14:00');
  const [mode, setMode] = useState<'start' | 'end'>('start');
  const [count, setCount] = useState('4');
  const [length, setLength] = useState('45');
  const [breakEvery, setBreakEvery] = useState('0');
  const [breakMinutes, setBreakMinutes] = useState('15');
  const [weeks, setWeeks] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const name = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? '';

  // the number of meetings, their length and the breaks fix how long the session is: from its start time, or back from its end time
  const n = Number(count) || 0;
  const shape = { count: n, minutes: Number(length), breakEvery: Number(breakEvery), breakMinutes: Number(breakMinutes) };
  const start = mode === 'start' ? toMinutes(from) : toMinutes(to) - planSpan(shape);
  const plan = useMemo(
    () => (start >= 0 && n > 0 ? planSlots({ ...shape, start, end: 0 }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [start, n, length, breakEvery, breakMinutes]
  );
  const fits = plan.length === n && (mode === 'start' || plan[plan.length - 1] + Number(length) === toMinutes(to));
  const total = plan.length * Number(weeks);

  async function addCategory() {
    setError('');
    try {
      await api('/meetings/categories', { method: 'POST', body: JSON.stringify({ name: catName, description: catDesc, minutes: Number(catMinutes) }) });
      setCatName('');
      setCatDesc('');
      reload();
    } catch (e) {
      setError(problem(e));
    }
  }
  async function open() {
    setBusy(true);
    setError('');
    setDone('');
    try {
      const r = await api<{ created: number; skipped: number }>('/meetings/slots', {
        method: 'POST',
        body: JSON.stringify({ categoryId: category || null, day, start, end: 0, count: n, minutes: Number(length), breakEvery: Number(breakEvery), breakMinutes: Number(breakMinutes), weeks: Number(weeks) }),
      });
      setDone(l('opened', { created: r.created }) + (r.skipped ? l('skipped', { skipped: r.skipped }) : ''));
      reload();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  async function cancelBooking(s: MeetingSlot) {
    if (!confirm(l('confirmCancelBooking', { name: s.bookedName }))) return;
    await api(`/meetings/slots/${s.id}/book`, { method: 'DELETE' }).catch((e) => setError(problem(e)));
    reload();
  }
  async function removeSlot(s: MeetingSlot) {
    if (!confirm(s.booked ? l('confirmRemoveBooked', { name: s.bookedName }) : l('confirmRemoveSlot'))) return;
    await api(`/meetings/slots/${s.id}`, { method: 'DELETE' }).catch((e) => setError(problem(e)));
    reload();
  }

  return (
    <>
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-brand text-xl font-bold">{l('categories')}</h2>
        <ul className="flex flex-col">
          {data.categories.map((c) => (
            <CategoryRow key={`${c.id}-${c.name}-${c.minutes}-${c.description}`} c={c} reload={reload} />
          ))}
        </ul>
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <input className="field" dir="auto" maxLength={60} placeholder={l('categoryName')} value={catName} onChange={(e) => setCatName(e.target.value)} />
          <input className="field" dir="auto" maxLength={300} placeholder={l('categoryDesc')} value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
          <label className="flex items-center gap-3">
            <span>{l('categoryMinutes')}</span>
            <input className="field w-24" inputMode="numeric" dir="ltr" value={catMinutes} onChange={(e) => setCatMinutes(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button className="btn btn-sm self-start" disabled={!catName.trim()} onClick={addCategory}>
            + {l('add')}
          </button>
        </div>
      </section>

      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-brand text-xl font-bold">{l('open')}</h2>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{l('forCategory')}</span>
          <select
            className="field"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              const c = data.categories.find((x) => x.id === e.target.value);
              if (c) setLength(String(c.minutes));
            }}
          >
            {!data.categories.length && <option value="">{l('noCategories')}</option>}
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{l('day')}</span>
          <input className="field" type="date" value={day} min={today()} onChange={(e) => setDay(e.target.value)} />
        </label>
        <div className="flex rounded-xl border border-line p-1" role="group">
          {(['start', 'end'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-10 flex-1 rounded-lg px-2 font-semibold ${mode === m ? 'bg-brand text-white dark:text-[#1a0008]' : 'text-dim'}`}>
              {l(m === 'start' ? 'byStart' : 'byEnd')}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {mode === 'start' ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold">{l('from')}</span>
              <input className="field" type="time" step={300} value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold">{l('to')}</span>
              <input className="field" type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">{l('count')}</span>
            <input className="field" inputMode="numeric" dir="ltr" maxLength={2} value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{l('length')}</span>
          <input className="field w-28" inputMode="numeric" dir="ltr" value={length} onChange={(e) => setLength(e.target.value.replace(/\D/g, ''))} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">{l('breakEvery')}</span>
            <select className="field" value={breakEvery} onChange={(e) => setBreakEvery(e.target.value)}>
              <option value="0">{l('breakEveryNone')}</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {breakEvery !== '0' && (
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold">{l('breakMinutes')}</span>
              <input className="field" inputMode="numeric" dir="ltr" value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value.replace(/\D/g, ''))} />
            </label>
          )}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{l('weeks')}</span>
          <select className="field" value={weeks} onChange={(e) => setWeeks(e.target.value)}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? l('weeksOne') : n}
              </option>
            ))}
          </select>
        </label>
        {n > 0 && !fits && <p className="text-red-300">{l('badTimes')}</p>}
        {fits && (
          <div className="flex flex-col gap-1.5">
            <span className="font-semibold">{l('startsEnds', { start: clock(plan[0]), end: clock(plan[plan.length - 1] + Number(length)) })}</span>
            <span className="text-dim">{l('preview', { n: plan.length })}</span>
            <div className="flex flex-wrap gap-1.5">
              {plan.map((s) => (
                <span key={s} dir="ltr" className="rounded-lg bg-card2 px-2 py-1 text-sm">
                  {span({ start: s, minutes: Number(length) })}
                </span>
              ))}
            </div>
          </div>
        )}
        {error && (
          <p className="text-red-300" role="alert">
            {error}
          </p>
        )}
        {done && (
          <p className="text-emerald-300" role="status">
            {done}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy || !fits || (data.categories.length > 0 && !category)} onClick={open}>
          {l('openButton', { n: total })}
        </button>
        <p className="text-sm text-dim">{l('inDiary')}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-heading text-xl font-bold">{l('schedule')}</h2>
        {data.slots.length === 0 && <p className="text-dim">{l('nothingYet')}</p>}
        {byDay(data.slots).map(([d, slots]) => (
          <div key={d} className="card flex flex-col p-3">
            <span className="pb-1 font-bold">{dayLabel(d)}</span>
            {slots.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2">
                <div className="flex min-w-0 flex-col">
                  <span>
                    <span dir="ltr" className="font-semibold">
                      {span(s)}
                    </span>
                    <span className="text-dim"> · {name(s.categoryId) || l('title')}</span>
                  </span>
                  {s.booked ? <span className="font-semibold text-brand">{s.bookedName}</span> : <span className="text-emerald-300">{l('freeSlot')}</span>}
                  {s.note && (
                    <span className="text-sm text-dim" dir="auto">
                      {s.note}
                    </span>
                  )}
                </div>
                <span className="flex gap-2">
                  {s.booked && (
                    <button className="btn btn-sm" onClick={() => cancelBooking(s)}>
                      {l('cancelBooking')}
                    </button>
                  )}
                  <button className="btn btn-sm" aria-label={`${l('removeSlot')} ${span(s)}`} onClick={() => removeSlot(s)}>
                    🗑
                  </button>
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </>
  );
}

/** Personal meetings: admins open times; students book themselves in. */
export default function Meetings() {
  const { l } = useL();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'book' | 'manage'>('book');
  const load = useCallback(() => {
    api<Data>('/meetings').then(setData, (e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <TopBar title={l('title')} back="/" />
      {!data ? (
        <Status error={error || undefined} onRetry={load} />
      ) : (
        <Page>
          {data.admin && (
            <div className="flex rounded-2xl border border-line p-1" role="tablist">
              {(['book', 'manage'] as const).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-11 flex-1 rounded-xl px-2 font-bold ${tab === k ? 'bg-brand text-white dark:text-[#1a0008]' : 'text-dim'}`}>
                  {l(k === 'book' ? 'tabBook' : 'tabManage')}
                </button>
              ))}
            </div>
          )}
          {data.admin && tab === 'manage' ? <Manage data={data} reload={load} /> : <Book data={data} reload={load} />}
        </Page>
      )}
    </>
  );
}
