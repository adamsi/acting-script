'use client';
import { useEffect, useState } from 'react';
import { apiBlob } from '@/lib/client';
import { errorText, useI18n, useUploadLimits, type Key } from '@/lib/i18n';
import { draftFromParsed, toWorksheet, type Draft } from '@/lib/table-draft';
import { ReadError } from '@/lib/script/types';
import { CharactersEditor, SpeechesEditor } from '@/components/TableEditor';
import Select from '@/components/Select';
import { Page, ProgressCard, Stepper, TopBar } from '@/components/ui';

/** The shared folder that holds the scene library. */
const DRIVE_URL = 'https://drive.google.com/drive/folders/1QGOSWQwotqiTN-d6cqKQK31gLVcYgFWK';
const MAX_BYTES = 4 * 1024 * 1024;
type View = 'home' | 'upload' | 'check' | 'ready';

const READ_ERRORS: Record<ReadError['code'], Key> = {
  unsupported: 'unsupported',
  old_doc: 'errOldDoc',
  image: 'errImage',
  empty: 'errEmpty',
  broken: 'errBroken',
};

function DriveIcon() {
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 14a3 3 0 0 1 3-3h9l4 5h17a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" />
      <path d="M16 27h16M16 33h10" />
    </svg>
  );
}

export default function Scenes() {
  const { t } = useI18n();
  const uploadLimits = useUploadLimits();
  const [view, setView] = useState<View>('home');
  const [fileName, setFileName] = useState('');
  const [draft, setDraftState] = useState<Draft | null>(null);
  /** the Hebrew name of the scene type that opens the heading; '' until the script is read */
  const [kind, setKind] = useState('');
  const [busy, setBusy] = useState<'' | 'parse' | 'build'>('');
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);

  const setDraft = (fn: (d: Draft) => Draft) => setDraftState((d) => (d ? fn(d) : d));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  // The heading of the file is always Hebrew, like the library itself.
  const kinds = [
    { value: 'מונולוג', label: t('kindMonologue') },
    { value: 'דיאלוג זוג', label: t('kindDuo') },
    { value: 'סצינה קבוצתית', label: t('kindGroup') },
  ];

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError('');
    if (f.size > MAX_BYTES) return setError(t('tooBig'));
    setFileName(f.name);
    setBusy('parse');
    try {
      // The script is read in the browser, by code: no server and no AI.
      const [{ readScript }, { parseScript }] = await Promise.all([import('@/lib/script/read'), import('@/lib/script/parse')]);
      const d = draftFromParsed(parseScript(await readScript(await f.arrayBuffer(), f.name)));
      setDraftState(d);
      setKind(kinds[Math.min(Math.max(d.characters.length, 1), 3) - 1].value);
      setView('check');
    } catch (e) {
      setError(t(e instanceof ReadError ? READ_ERRORS[e.code] : 'errBroken'));
    } finally {
      setBusy('');
    }
  }

  function download(f: { url: string; name: string }) {
    const a = document.createElement('a');
    a.href = f.url;
    a.download = f.name;
    // in the page while it is clicked: some browsers ignore the file name otherwise
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function build() {
    if (!draft) return;
    setError('');
    setBusy('build');
    try {
      const scene = toWorksheet(draft);
      const blob = await apiBlob('/scenes/format', { method: 'POST', body: JSON.stringify({ ...scene, kind }) });
      const name = `${[kind, scene.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'scene'}.docx`;
      const made = { url: URL.createObjectURL(blob), name };
      setFile(made);
      download(made);
      setView('ready');
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setBusy('');
    }
  }

  const valid = !!draft && toWorksheet(draft).lines.length > 0;
  const openLibrary = (
    <a className="btn btn-primary w-full text-xl" href={DRIVE_URL} target="_blank" rel="noreferrer">
      {t('scenesOpen')} ↗
    </a>
  );

  return (
    <>
      <TopBar title={t('toolScenes')} back="/" />
      <Page>
        {view !== 'home' && <Stepper steps={[t('stepUpload'), t('stepCheck'), t('stepDownload')]} current={view === 'upload' ? 0 : view === 'check' ? 1 : 2} />}
        {error && <p className="card border-red-400/50 p-4 text-red-300" dir="auto" role="alert">{error}</p>}
        {busy === 'parse' && <ProgressCard title={t('analyzing')} hint={fileName} estimateMs={4000} />}
        {busy === 'build' && <ProgressCard title={t('sceneCreating')} estimateMs={3000} />}

        {!busy && view === 'home' && (
          <>
            <section className="card flex flex-col gap-4 p-5">
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-violet-400/15 text-violet-300">
                  <DriveIcon />
                </span>
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold leading-snug">{t('scenesDrive')}</h2>
                  <p className="mt-1 leading-snug text-dim">{t('scenesDriveHint')}</p>
                </div>
              </div>
              {openLibrary}
            </section>

            <section className="card flex flex-col gap-4 p-5">
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#e0245e]/15 text-3xl" aria-hidden>
                  📄
                </span>
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold leading-snug">{t('scenesFormat')}</h2>
                  <p className="mt-1 leading-snug text-dim">{t('scenesFormatHint')}</p>
                </div>
              </div>
              <button className="btn w-full text-xl" onClick={() => setView('upload')}>
                {t('scenesFormatStart')}
              </button>
            </section>
          </>
        )}

        {!busy && view === 'upload' && (
          <label className="card flex cursor-pointer flex-col items-center gap-4 p-10 text-center">
            <span className="text-6xl" aria-hidden>📄</span>
            <span className="text-xl text-dim">{t('uploadHint')}</span>
            <span className="text-dim">{uploadLimits}</span>
            <span className="btn btn-primary text-xl">{t('chooseFile')}</span>
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.docx,.odt,.rtf,.html,.htm,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/*"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        )}

        {!busy && view === 'check' && draft && (
          <>
            <Select label={t('sceneKind')} value={kind} options={kinds} onChange={setKind} />
            <input className="field text-2xl font-bold" dir="auto" aria-label={t('sceneFrom')} placeholder={t('sceneFrom')} value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
            <input className="field" dir="auto" aria-label={t('sceneCredit')} placeholder={t('sceneCredit')} value={draft.author} onChange={(e) => setDraft((d) => ({ ...d, author: e.target.value }))} />
            <CharactersEditor draft={draft} update={setDraft} />
            <SpeechesEditor draft={draft} update={setDraft} />
          </>
        )}

        {!busy && view === 'ready' && file && (
          <div className="card flex flex-col items-center gap-4 p-8 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-other/15 text-4xl text-other" aria-hidden>✓</span>
            <p className="text-2xl font-bold">{t('sceneReady')}</p>
            <p className="text-dim">{t('sceneReadyHint')}</p>
            {openLibrary}
            <button className="btn w-full" onClick={() => download(file)}>
              ⬇ {t('sceneDownloadAgain')}
            </button>
            <button className="btn w-full" onClick={() => setView('check')}>
              {t('backToEdit')}
            </button>
            <button className="btn w-full" onClick={() => setView('upload')}>
              {t('sceneAnother')}
            </button>
          </div>
        )}
      </Page>

      {!busy && (view === 'upload' || view === 'check') && (
        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-2xl gap-3">
            <button className="btn" onClick={() => setView(view === 'check' ? 'upload' : 'home')}>
              {t('previous')}
            </button>
            {view === 'check' && (
              <button className="btn btn-primary flex-1 text-xl" disabled={!valid} onClick={build}>
                ✓ {t('sceneCreate')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
