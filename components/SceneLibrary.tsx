'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { errorText, useI18n } from '@/lib/i18n';
import { findScenes, type SceneLibrary as Library } from '@/lib/scene-library-core';
import { Chevron, ProgressCard, Status } from './ui';

/** Kept while the app is open, so coming back from a scene shows the same list at once. */
let last: Library | null = null;
let lastCategory = '';
let lastSearch = '';

export default function SceneLibrary() {
  const { t } = useI18n();
  const [library, setLibrary] = useState<Library | null>(last);
  const [error, setError] = useState('');
  const [category, setCategory] = useState(lastCategory);
  const [search, setSearch] = useState(lastSearch);
  lastCategory = category;
  lastSearch = search;

  const load = useCallback(() => {
    setError('');
    api<Library>('/scenes/library').then(
      (l) => {
        last = l;
        setLibrary(l);
        // the folder may have been renamed or emptied since
        setCategory((c) => (l.categories.includes(c) ? c : ''));
      },
      (e) => !last && setError(errorText(e, t))
    );
  }, [t]);
  // Follows the folder: read again every minute while the screen is in view, and when coming back to it.
  useEffect(() => {
    load();
    const again = () => document.visibilityState === 'visible' && load();
    const timer = setInterval(again, 60_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [load]);

  if (error) return <Status error={error} onRetry={load} />;
  if (!library) return <ProgressCard title={t('libraryLoading')} estimateMs={4000} />;

  const shown = findScenes(library, category, search);
  const tab = (value: string, label: string) => (
    <button key={value} className={`btn btn-sm shrink-0 ${category === value ? 'btn-primary' : ''}`} aria-pressed={category === value} onClick={() => setCategory(value)}>
      {label}
    </button>
  );
  return (
    <section className="flex flex-col gap-3">
      <input className="field text-lg" type="search" dir="auto" placeholder={t('librarySearch')} aria-label={t('librarySearch')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {tab('', t('libraryAll'))}
        {library.categories.map((c) => tab(c, c))}
      </div>
      <p className="text-dim" role="status">
        {shown.length === 1 ? t('libraryCountOne') : t('libraryCount').replace('{n}', String(shown.length))}
      </p>
      {!shown.length && <p className="card p-6 text-center text-dim">{t('libraryNone')}</p>}
      <ul className="flex flex-col gap-2">
        {shown.map((s) => (
          <li key={s.id}>
            <Link href={`/scenes/${encodeURIComponent(s.id)}`} className="card flex items-center gap-3 p-4">
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug" dir="auto">{s.title}</span>
                <span className="block text-dim" dir="auto">{[!category && s.category, ...s.folders].filter(Boolean).join(' · ')}</span>
              </span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
