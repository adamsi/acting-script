'use client';
import { useEffect, useState } from 'react';
import { api, apiBlob } from '@/lib/client';
import { errorText, useI18n, useUploadLimits, type Key } from '@/lib/i18n';
import { draftFromParsed, draftFromScene, mostlyForeign, toWorksheet, type Draft } from '@/lib/table-draft';
import type { SceneText } from '@/lib/gemini';
import { ReadError } from '@/lib/script/types';
import { CharactersEditor, SpeechesEditor } from '@/components/TableEditor';
import Select from '@/components/Select';
import { Page, ProgressCard, Stepper, TopBar } from '@/components/ui';

/** The shared folder that holds the scene library. */
/** The scene library: the studio's "סצינות 2027" folder. Scenes are not added there directly but sent to SCENES_EMAIL. */
const DRIVE_URL = 'https://drive.google.com/drive/folders/1P3NUkdwQNmrHod9FpQcm0R50QFQ4gnc2';
const SCENES_EMAIL = 'Chubbuckisrael@gmail.com';
const mailto = (subject: string) => `mailto:${SCENES_EMAIL}?subject=${encodeURIComponent(subject)}`;
const MAX_BYTES = 4 * 1024 * 1024;
/** A scanned PDF goes to the AI as it is: at most this big (the request has to stay under the server's limit). */
const MAX_SCAN_BYTES = 3 * 1024 * 1024;
/** Photos of pages, read together in one go. */
const MAX_PICTURES = 6;
const isPicture = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name);
const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

async function base64(f: File): Promise<string> {
  const bytes = new Uint8Array(await f.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
type View = 'home' | 'upload' | 'check' | 'ready';

const READ_ERRORS: Record<ReadError['code'], Key> = {
  unsupported: 'unsupported',
  old_doc: 'errOldDoc',
  image: 'scenesMixedFiles',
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
  const [busy, setBusy] = useState<'' | 'parse' | 'ai' | 'translate' | 'build'>('');
  /** the scene as it was before translating, to go back to */
  const [original, setOriginal] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ url: string; name: string; blob: Blob } | null>(null);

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

  function opened(d: Draft) {
    setDraftState(d);
    setOriginal(null);
    setKind(kinds[Math.min(Math.max(d.characters.length, 1), 3) - 1].value);
    setView('check');
  }

  /** Photos of the pages, or a scanned PDF: the AI reads the text. */
  async function readWithAi(files: { mimeType: string; data: string }[]) {
    setBusy('ai');
    const scene = await api<SceneText>('/scenes/ai', { method: 'POST', body: JSON.stringify({ action: 'read', files }) });
    opened(draftFromScene(scene));
  }

  async function onFiles(list: FileList | null) {
    const files = [...(list ?? [])];
    if (!files.length) return;
    setError('');
    setFileName(files.map((f) => f.name).join(', '));
    try {
      if (files.every(isPicture)) {
        if (files.length > MAX_PICTURES) return setError(t('scenesTooManyPictures').replace('{n}', String(MAX_PICTURES)));
        setBusy('ai');
        const { shrinkPhoto } = await import('@/lib/class-photo-canvas');
        const pictures = [];
        for (const f of files) {
          try {
            pictures.push({ mimeType: 'image/jpeg', data: (await shrinkPhoto(f, 1800, 0.85)).split(',')[1] });
          } catch {
            return setError(t('scenesBadPicture'));
          }
        }
        return await readWithAi(pictures);
      }
      const f = files[0];
      if (f.size > MAX_BYTES) return setError(t('tooBig'));
      setBusy('parse');
      // A file with text is read in the browser, by code: no server and no AI.
      const [{ readScript }, { parseScript }] = await Promise.all([import('@/lib/script/read'), import('@/lib/script/parse')]);
      try {
        opened(draftFromParsed(parseScript(await readScript(await f.arrayBuffer(), f.name))));
      } catch (e) {
        // a scanned PDF has no text in it: the AI reads the pages
        if (!(e instanceof ReadError && e.code === 'empty' && isPdf(f))) throw e;
        if (f.size > MAX_SCAN_BYTES) return setError(t('scenesScanTooBig'));
        await readWithAi([{ mimeType: 'application/pdf', data: await base64(f) }]);
      }
    } catch (e) {
      setError(e instanceof ReadError ? t(READ_ERRORS[e.code]) : errorText(e, t));
    } finally {
      setBusy('');
    }
  }

  async function translate() {
    if (!draft) return;
    setError('');
    setBusy('translate');
    try {
      const scene = await api<SceneText>('/scenes/ai', { method: 'POST', body: JSON.stringify({ action: 'translate', ...toWorksheet(draft) }) });
      setOriginal(draft);
      setDraftState(draftFromScene(scene));
    } catch (e) {
      setError(errorText(e, t));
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
      const made = { url: URL.createObjectURL(blob), name, blob };
      setFile(made);
      download(made);
      setView('ready');
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setBusy('');
    }
  }

  /** On a phone the file itself goes to the mail app (share sheet); elsewhere a new mail opens, to attach the downloaded file to. */
  async function sendByEmail(f: { name: string; blob: Blob }) {
    const doc = new File([f.blob], f.name, { type: f.blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    if (navigator.canShare?.({ files: [doc] })) {
      try {
        await navigator.share({ files: [doc], title: f.name, text: t('scenesEmailShareText').replace('{email}', SCENES_EMAIL) });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    window.location.href = mailto(`${f.name.replace(/\.docx$/, '')} – ${t('scenesEmailFolder')}`);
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
        {busy === 'ai' && <ProgressCard title={t('scenesReadingPictures')} hint={fileName} estimateMs={30000} />}
        {busy === 'translate' && <ProgressCard title={t('scenesTranslating')} estimateMs={40000} />}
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
              <p className="text-dim">
                {t('scenesAddByEmail')}{' '}
                <a className="font-semibold text-brand underline" href={mailto(t('scenesEmailSubject'))} dir="ltr">
                  {SCENES_EMAIL}
                </a>
              </p>
              <p className="-mt-2 text-dim">{t('scenesEmailSubjectHint')}</p>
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
            <span className="text-xl text-dim">{t('scenesUploadHint')}</span>
            <span className="text-dim">{t('scenesUploadMore')}</span>
            <span className="text-dim">{uploadLimits}</span>
            <span className="btn btn-primary text-xl">{t('chooseFile')}</span>
            <input
              type="file"
              className="sr-only"
              multiple
              accept=".pdf,.docx,.odt,.rtf,.html,.htm,.txt,.md,.jpg,.jpeg,.png,.webp,.heic,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/*,image/*"
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}

        {!busy && view === 'check' && draft && (
          <>
            {original ? (
              <div className="card flex flex-col gap-3 border-emerald-400/40 p-4" role="status">
                <p className="font-semibold">✓ {t('scenesTranslated')}</p>
                <p className="text-dim">{t('scenesTranslatedHint')}</p>
                <button className="btn btn-sm self-start" onClick={() => (setDraftState(original), setOriginal(null))}>
                  {t('scenesBackToOriginal')}
                </button>
              </div>
            ) : (
              mostlyForeign(draft) && (
                <div className="card flex flex-col gap-3 border-brand/40 p-4">
                  <p className="text-lg font-bold">🌐 {t('scenesForeign')}</p>
                  <p className="text-dim">{t('scenesForeignHint')}</p>
                  <button className="btn btn-primary" onClick={translate}>
                    {t('scenesTranslate')}
                  </button>
                </div>
              )
            )}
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
            <p className="text-dim">{t('sceneReadyHint').replace('{email}', SCENES_EMAIL)}</p>
            <button className="btn btn-primary w-full text-xl" onClick={() => sendByEmail(file)}>
              ✉ {t('scenesSendEmail')}
            </button>
            <p className="text-sm text-dim" dir="ltr">{SCENES_EMAIL}</p>
            <p className="text-sm font-semibold">{t('scenesEmailSubjectHint')}</p>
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
