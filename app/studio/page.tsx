'use client';
import { useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, useConfig } from '@/lib/client';
import { useI18n, type Key } from '@/lib/i18n';
import { israeliId, LOCK_CHECKLIST, STUDIO_RULES } from '@/lib/studio-rules';
import type { StudioVisit, StudioVisitFull } from '@/lib/studio-visits';
import SignaturePad, { type SignaturePadHandle } from '@/components/SignaturePad';
import { Page, Status, TopBar } from '@/components/ui';

const PROBLEMS: Record<string, Key> = {
  not_accepted: 'studioErrAccept',
  no_name: 'studioErrName',
  bad_id: 'studioErrId',
  no_signature: 'studioErrSign',
  checklist: 'studioErrChecklist',
  not_found: 'studioErrNoVisit',
};

function Rules() {
  return (
    <div className="flex flex-col gap-3 text-[1.02rem] leading-relaxed" dir="rtl" lang="he">
      {STUDIO_RULES.map((p, i) =>
        typeof p === 'string' ? (
          <p key={i}>{p}</p>
        ) : (
          <ol key={i} className="flex list-decimal flex-col gap-1.5 ps-6 marker:font-bold marker:text-brand">
            {p.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        )
      )}
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors ${checked ? 'border-brand bg-brand/10' : 'border-line bg-card'}`}>
      <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-lg font-semibold leading-snug">{children}</span>
    </label>
  );
}

/** Admins: every visit of the last year, with its signature. */
function Visits() {
  const { t, lang } = useI18n();
  const [list, setList] = useState<StudioVisitFull[] | null>(null);
  const [error, setError] = useState('');
  const when = (iso: string) => new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  useEffect(() => {
    api<StudioVisitFull[]>('/admin/studio').then(setList, (e) => setError(e.message));
  }, []);
  if (!list) return <Status error={error} />;
  if (!list.length) return <p className="text-dim">{t('studioNoVisits')}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {list.map((v) => (
        <li key={v.id} className="card flex flex-col gap-2 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xl font-bold">{v.name}</span>
            <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${v.lockedAt ? 'bg-emerald-400/15 text-emerald-300' : 'bg-orange-400/15 text-orange-300'}`}>
              {v.lockedAt ? t('studioLocked') : t('studioNotLocked')}
            </span>
          </div>
          {v.idNumber && (
            <span>
              {t('studioId')}: <span dir="ltr" className="font-semibold">{v.idNumber}</span>
            </span>
          )}
          {v.accountName && <span className="text-sm text-dim">{v.accountName}</span>}
          <span className="text-dim">
            {t('studioSignedAt')}: <span dir="ltr">{when(v.signedAt)}</span>
            {v.lockedAt && (
              <>
                {' · '}
                {t('studioLockedAt')}: <span dir="ltr">{when(v.lockedAt)}</span>
              </>
            )}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={v.signature} alt={`${t('studioSignature')} - ${v.name}`} className="h-24 w-auto self-start rounded-xl border border-line bg-white p-1" />
        </li>
      ))}
    </ul>
  );
}

/**
 * The studio: coming in (signing the rules: taking responsibility, with a drawn signature) and leaving
 * (the locking checklist). Signatures are kept for a year; admins see them here.
 */
export default function Studio() {
  const { t } = useI18n();
  const { user } = useUser();
  const config = useConfig();
  const [visit, setVisit] = useState<StudioVisit | null | undefined>(undefined);
  const [stage, setStage] = useState<'in' | 'out' | 'admin'>('in');
  const [name, setName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [signed, setSigned] = useState(false);
  const [checks, setChecks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pad = useRef<SignaturePadHandle>(null);
  const onSigned = useCallback((s: boolean) => setSigned(s), []);

  const problem = (e: unknown) => {
    const code = (e as { code?: string })?.code;
    return code && PROBLEMS[code] ? t(PROBLEMS[code]) : e instanceof Error ? e.message : String(e);
  };

  useEffect(() => {
    api<StudioVisit | null>('/studio').then(
      (v) => {
        setVisit(v);
        // back after signing: straight to locking up
        if (v && !v.lockedAt) setStage('out');
      },
      () => setVisit(null)
    );
  }, []);
  useEffect(() => {
    if (user && !name) setName(user.fullName ?? '');
  }, [user, name]);

  async function sign() {
    setError('');
    const signature = pad.current?.toDataURL();
    if (!accepted) return setError(t('studioErrAccept'));
    if (name.trim().length < 2) return setError(t('studioErrName'));
    if (!israeliId(idNumber)) return setError(t('studioErrId'));
    if (!signature) return setError(t('studioErrSign'));
    setBusy(true);
    try {
      setVisit(await api<StudioVisit>('/studio', { method: 'POST', body: JSON.stringify({ name, idNumber, signature, accepted }) }));
      setChecks([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }

  async function lock() {
    if (!visit) return;
    setError('');
    setBusy(true);
    try {
      setVisit(await api<StudioVisit>(`/studio/${visit.id}`, { method: 'PUT', body: JSON.stringify({ checklist: checks }) }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const open = visit && !visit.lockedAt;
  const tabs: ['in' | 'out' | 'admin', string][] = [
    ['in', t('studioStageIn')],
    ['out', t('studioStageOut')],
    ...(config?.admin ? [['admin', t('studioStageAdmin')] as ['admin', string]] : []),
  ];

  return (
    <>
      <TopBar title={t('studioRulesShort')} back="/" />
      <Page>
        <div className="flex flex-col items-center gap-3 pt-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-20 w-auto rounded-xl shadow-lg shadow-black/20" />
          <h2 className="text-brand text-2xl font-bold">{t('studioHeading')}</h2>
        </div>

        <div className="flex rounded-2xl border border-line p-1" role="tablist">
          {tabs.map(([s, label]) => (
            <button
              key={s}
              role="tab"
              aria-selected={stage === s}
              className={`min-h-11 flex-1 rounded-xl px-2 text-[0.95rem] font-bold ${stage === s ? 'bg-brand text-white dark:text-[#1a0008]' : 'text-dim'}`}
              onClick={() => {
                setStage(s);
                setError('');
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {visit === undefined ? (
          <Status />
        ) : stage === 'admin' ? (
          <Visits />
        ) : stage === 'in' ? (
          open ? (
            <div className="card flex flex-col items-center gap-3 p-6 text-center" role="status">
              <span className="text-5xl" aria-hidden>
                ✍️
              </span>
              <p className="text-xl font-bold">{t('studioSignedOk').replace('{name}', visit.name).replace('{time}', time(visit.signedAt))}</p>
              <p className="text-dim">{t('studioComeBack')}</p>
              <button className="btn btn-primary mt-2 w-full" onClick={() => setStage('out')}>
                {t('studioToLock')}
              </button>
            </div>
          ) : (
            <>
              <div className="card flex flex-col gap-3 p-5">
                <h3 className="text-brand text-xl font-bold">{t('studioRulesTitle')}</h3>
                <Rules />
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">{t('studioName')}</span>
                <input className="field" dir="auto" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">{t('studioId')}</span>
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
              <Check checked={accepted} onChange={setAccepted}>
                {t('studioAccept')}
              </Check>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{t('studioSignHere')}</span>
                  <button type="button" className="btn btn-sm" onClick={() => pad.current?.clear()} disabled={!signed}>
                    {t('studioClear')}
                  </button>
                </div>
                <SignaturePad ref={pad} onChange={onSigned} label={t('studioSignHere')} />
              </div>
              {error && (
                <p className="text-red-300" role="alert">
                  {error}
                </p>
              )}
              <button className="btn btn-primary" disabled={busy || !accepted || !signed || name.trim().length < 2} onClick={sign}>
                {busy ? t('saving') : t('studioSign')}
              </button>
              <p className="text-center text-sm text-dim">{t('studioKept')}</p>
            </>
          )
        ) : !visit ? (
          <div className="card flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-lg">{t('studioSignFirst')}</p>
            <button className="btn btn-primary w-full" onClick={() => setStage('in')}>
              {t('studioStageIn')}
            </button>
          </div>
        ) : visit.lockedAt ? (
          <div className="card flex flex-col items-center gap-3 p-6 text-center" role="status">
            <span className="text-5xl" aria-hidden>
              🔒
            </span>
            <p className="text-xl font-bold">{t('studioLockedOk').replace('{time}', time(visit.lockedAt))}</p>
            <p className="text-dim">{t('studioThanks')}</p>
          </div>
        ) : (
          <>
            <p className="text-lg">{t('studioLockIntro').replace('{name}', visit.name).replace('{time}', time(visit.signedAt))}</p>
            <div className="flex flex-col gap-2.5">
              {LOCK_CHECKLIST.map((item) => (
                <Check key={item.id} checked={checks.includes(item.id)} onChange={(on) => setChecks((c) => (on ? [...c, item.id] : c.filter((x) => x !== item.id)))}>
                  {item.text}
                </Check>
              ))}
            </div>
            {error && (
              <p className="text-red-300" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary" disabled={busy || checks.length < LOCK_CHECKLIST.length} onClick={lock}>
              {busy ? t('saving') : checks.length < LOCK_CHECKLIST.length ? t('studioTickAll').replace('{n}', String(LOCK_CHECKLIST.length - checks.length)) : t('studioLock')}
            </button>
          </>
        )}
      </Page>
    </>
  );
}
