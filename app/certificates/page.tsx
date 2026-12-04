'use client';
import JSZip from 'jszip';
import { useRef, useState } from 'react';
import { apiBlob, useConfig } from '@/lib/client';
import { buildCertificate, namesFromDocx, namesFromText, namesFromXlsx, uniqueFileNames } from '@/lib/certificate';
import { useI18n } from '@/lib/i18n';
import { today } from '@/lib/rehearsal-core';
import { Page, Status, TopBar } from '@/components/ui';

type DirectoryHandle = { getFileHandle: (name: string, o: { create: boolean }) => Promise<{ createWritable: () => Promise<{ write: (d: Blob) => Promise<void>; close: () => Promise<void> }> }> };
type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: 'readwrite' }) => Promise<DirectoryHandle> };

/** Admins only: course-completion certificates, one Word file per participant, from the studio's template. */
export default function Certificates() {
  const { t, lang } = useI18n();
  const config = useConfig();
  const [issued, setIssued] = useState(() => today());
  const [startMonth, setStartMonth] = useState(() => String(new Date().getMonth() + 1).padStart(2, '0'));
  const [startYear, setStartYear] = useState(() => String(new Date().getFullYear()));
  const [list, setList] = useState('');
  const [background, setBackground] = useState<'dark' | 'white'>('dark');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const names = namesFromText(list);
  const canPickFolder = typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function';
  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { month: 'long' }));

  async function readList(file: File) {
    setError('');
    try {
      const ext = file.name.toLowerCase().split('.').pop();
      const found = ext === 'docx' ? await namesFromDocx(await file.arrayBuffer()) : ext === 'xlsx' ? await namesFromXlsx(await file.arrayBuffer()) : namesFromText(await file.text());
      if (!found.length) return setError(t('certNoNames'));
      setList(found.join('\n'));
    } catch {
      setError(t('certBadFile'));
    }
  }

  /** Every certificate, with the file name it is saved as. */
  async function build(): Promise<{ file: string; data: Uint8Array }[]> {
    const template = await (await apiBlob('/admin/certificates/template')).arrayBuffer();
    const start = `${startYear}-${startMonth}`;
    const files = uniqueFileNames(names);
    const out = [];
    for (let i = 0; i < names.length; i++) out.push({ file: files[i], data: await buildCertificate(template, { name: names[i], issued, start, background }) });
    return out;
  }

  async function run(to: 'zip' | 'folder') {
    setError('');
    setDone('');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issued) || !/^\d{4}$/.test(startYear)) return setError(t('certBadDate'));
    if (!names.length) return setError(t('certNoNames'));
    let folder: DirectoryHandle | null = null;
    if (to === 'folder') {
      try {
        folder = await (window as PickerWindow).showDirectoryPicker!({ mode: 'readwrite' });
      } catch {
        return; // the admin closed the folder picker
      }
    }
    setBusy(true);
    try {
      const certs = await build();
      if (folder) {
        for (const c of certs) {
          const w = await (await folder.getFileHandle(c.file, { create: true })).createWritable();
          await w.write(new Blob([c.data as BlobPart]));
          await w.close();
        }
      } else {
        const zip = new JSZip();
        for (const c of certs) zip.file(c.file, c.data);
        const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `תעודות סיום ${startYear}-${startMonth}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setDone(t(folder ? 'certSaved' : 'certDownloaded').replace('{n}', String(certs.length)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!config) return <><TopBar title={t('toolCertificates')} back="/" /><Status /></>;
  if (!config.admin)
    return (
      <>
        <TopBar title={t('toolCertificates')} back="/" />
        <p className="p-8 text-center text-xl text-dim">{t('certAdminsOnly')}</p>
      </>
    );

  return (
    <>
      <TopBar title={t('toolCertificates')} back="/" />
      <Page>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('certIssued')}</span>
          <input className="field" type="date" value={issued} onChange={(e) => setIssued(e.target.value)} />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('certStart')}</span>
          <div className="flex gap-3">
            <select className="field flex-1" aria-label={t('certStartMonth')} value={startMonth} onChange={(e) => setStartMonth(e.target.value)}>
              {months.map((m, i) => (
                <option key={m} value={String(i + 1).padStart(2, '0')}>
                  {m}
                </option>
              ))}
            </select>
            <input className="field w-28" inputMode="numeric" dir="ltr" maxLength={4} aria-label={t('certStartYear')} value={startYear} onChange={(e) => setStartYear(e.target.value.replace(/\D/g, ''))} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('certBackground')}</span>
          <div className="flex rounded-xl border border-line p-1" role="group" aria-label={t('certBackground')}>
            {(['dark', 'white'] as const).map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={background === b}
                className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 font-semibold ${background === b ? 'bg-mine text-[#1a1300]' : 'text-dim'}`}
                onClick={() => setBackground(b)}
              >
                <span className={`h-4 w-6 rounded border border-line ${b === 'dark' ? 'bg-[#404040]' : 'bg-white'}`} aria-hidden />
                {t(b === 'dark' ? 'certDark' : 'certWhite')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{t('certNames')}</span>
            <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>
              ⬆ {t('certUpload')}
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept=".txt,.csv,.docx,.xlsx,text/plain,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readList(f);
                e.target.value = '';
              }}
            />
          </div>
          <textarea className="field min-h-48 leading-relaxed" dir="auto" placeholder={t('certNamesPh')} value={list} onChange={(e) => setList(e.target.value)} />
          <p className="text-sm text-dim">{t('certNamesHint')}</p>
        </div>

        {names.length > 0 && <p className="font-semibold">{t('certCount').replace('{n}', String(names.length))}</p>}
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

        <div className="flex flex-col gap-3 sm:flex-row">
          {canPickFolder && (
            <button className="btn btn-primary flex-1" disabled={busy || !names.length} onClick={() => run('folder')}>
              📁 {busy ? t('certMaking') : t('certToFolder')}
            </button>
          )}
          <button className={`btn flex-1 ${canPickFolder ? '' : 'btn-primary'}`} disabled={busy || !names.length} onClick={() => run('zip')}>
            ⬇ {busy ? t('certMaking') : t('certZip')}
          </button>
        </div>
        {canPickFolder && <p className="text-sm text-dim">{t('certFolderHint')}</p>}
      </Page>
    </>
  );
}
