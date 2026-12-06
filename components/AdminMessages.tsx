'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import type { Feedback } from '@/lib/feedback-types';
import { useI18n } from '@/lib/i18n';
import { Status } from './ui';

/** Admin panel: what users sent from the foot of the pages (fault reports and suggestions). Open ones first. */
export default function AdminMessages() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Feedback[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'bug' | 'idea'>('all');
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    api<Feedback[]>('/admin/feedback').then(setItems, (e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  const when = (iso: string) => new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  async function handle(f: Feedback) {
    setItems((list) => list && list.map((x) => (x.id === f.id ? { ...x, handled: !f.handled } : x)));
    await api(`/admin/feedback/${f.id}`, { method: 'PATCH', body: JSON.stringify({ handled: !f.handled }) }).catch(load);
  }
  async function remove(f: Feedback) {
    if (!confirm(t('fbDeleteConfirm'))) return;
    setItems((list) => list && list.filter((x) => x.id !== f.id));
    await api(`/admin/feedback/${f.id}`, { method: 'DELETE' }).catch(load);
  }

  const shown = (items ?? []).filter((f) => filter === 'all' || f.kind === filter);
  const open = (items ?? []).filter((f) => !f.handled).length;
  return (
    <section className="card flex flex-col gap-4 p-5" aria-label={t('fbAdminTitle')}>
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1 text-2xl font-bold">
          {t('fbAdminTitle')}
          {open > 0 && (
            <span className="ms-2 rounded-full bg-mine px-2.5 py-0.5 align-middle text-base font-bold text-black" data-open-count>
              {open}
            </span>
          )}
        </h2>
        <button className="btn btn-sm" onClick={load}>
          ↻ {t('refresh')}
        </button>
      </div>
      <div className="flex gap-2" role="tablist">
        {(['all', 'bug', 'idea'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={filter === k} className={`btn btn-sm flex-1 ${filter === k ? 'btn-primary' : ''}`} onClick={() => setFilter(k)}>
            {k === 'all' ? t('fbAll') : k === 'bug' ? t('fbBugs') : t('fbIdeas')}
          </button>
        ))}
      </div>
      {error ? (
        <p className="text-red-400" role="alert">
          {error}
        </p>
      ) : !items ? (
        <Status />
      ) : shown.length === 0 ? (
        <p className="text-dim">{t('fbAdminNone')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((f) => (
            <li key={f.id} className={`rounded-xl border border-line p-3 ${f.handled ? 'opacity-60' : ''}`} data-feedback={f.kind}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`rounded-full px-2.5 py-0.5 font-bold ${f.kind === 'bug' ? 'bg-red-400/15 text-red-500' : 'bg-emerald-400/15 text-emerald-600'}`}>{f.kind === 'bug' ? t('fbBugTag') : t('fbIdeaTag')}</span>
                {f.handled && <span className="text-dim">✓ {t('fbHandled')}</span>}
                <span className="text-dim">{when(f.createdAt)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-lg leading-relaxed" dir="auto">
                {f.message}
              </p>
              <p className="mt-2 truncate text-sm text-dim" dir="ltr" title={f.device}>
                {f.email ?? f.userId}
                {f.page && ` · ${f.page}`}
              </p>
              <div className="mt-3 flex gap-2">
                <button className="btn btn-sm flex-1" onClick={() => handle(f)}>
                  {f.handled ? t('fbUnhandle') : `✓ ${t('fbHandle')}`}
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => remove(f)}>
                  {t('delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
