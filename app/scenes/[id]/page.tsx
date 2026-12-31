'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, apiBlob } from '@/lib/client';
import { errorText, useI18n } from '@/lib/i18n';
import type { LibraryScene, SceneLibrary } from '@/lib/scene-library-core';
import { ReadError, type RawLine } from '@/lib/script/types';
import { Page, ProgressCard, Status, TopBar } from '@/components/ui';

/** A line as in the file: a short bold line is a speaker's name or a heading, and is centred. */
function SceneLine({ line }: { line: RawLine }) {
  if (line.bold && line.text.length <= 60) return <p className="mt-5 text-center font-bold" dir="auto">{line.text}</p>;
  const name = line.boldPrefix && line.text.startsWith(line.boldPrefix) ? line.boldPrefix : '';
  return (
    <p className={`${name ? 'mt-4' : 'mt-1'} ${line.centered ? 'text-center' : ''} ${line.bold ? 'font-bold' : ''} ${line.italic ? 'italic' : ''}`} dir="auto">
      {name && <strong>{name}</strong>}
      {line.text.slice(name.length)}
    </p>
  );
}

export default function LibraryScenePage() {
  const { t } = useI18n();
  const { id: param } = useParams<{ id: string }>();
  const id = decodeURIComponent(param);
  const [scene, setScene] = useState<LibraryScene | null>(null);
  const [file, setFile] = useState<{ url: string; picture: boolean } | null>(null);
  /** null while reading; empty when the text cannot be shown (a scan, an old Word file) */
  const [lines, setLines] = useState<RawLine[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [library, blob] = await Promise.all([api<SceneLibrary>('/scenes/library'), apiBlob(`/scenes/library/${encodeURIComponent(id)}`)]);
      const s = library.scenes.find((x) => x.id === id) ?? null;
      const picture = blob.type.startsWith('image/');
      setScene(s);
      setFile({ url: URL.createObjectURL(blob), picture });
      if (picture) return setLines([]);
      try {
        const { readScript } = await import('@/lib/script/read');
        setLines(await readScript(await blob.arrayBuffer(), s?.fileName ?? ''));
      } catch (e) {
        if (!(e instanceof ReadError)) throw e;
        setLines([]);
      }
    } catch (e) {
      setError(errorText(e, t));
    }
  }, [id, t]);
  useEffect(() => void load(), [load]);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  return (
    <>
      <TopBar title={t('toolScenes')} back="/scenes" />
      <Page>
        {error && <Status error={error} onRetry={load} />}
        {!error && !(file && lines) && <ProgressCard title={t('libraryOpening')} estimateMs={3000} />}
        {!error && file && lines && (
          <>
            <div>
              <h2 className="text-2xl font-bold leading-snug" dir="auto">{scene?.title}</h2>
              <p className="mt-1 text-dim" dir="auto">{[scene?.category, ...(scene?.folders ?? [])].filter(Boolean).join(' · ')}</p>
            </div>
            <a className="btn btn-primary w-full text-xl" href={file.url} download={scene?.fileName ?? 'scene'}>
              ⬇ {t('libraryDownload')}
            </a>
            {lines.length > 0 && (
              <div className="-mt-1 flex flex-col gap-1">
                <a className="btn w-full text-xl" href={`/chubbuck?scene=${encodeURIComponent(id)}`}>
                  ▦ {t('libraryChubbuck')}
                </a>
                <p className="text-center text-sm text-dim">{t('libraryChubbuckHint')}</p>
              </div>
            )}
            {file.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.url} alt={scene?.title ?? ''} className="w-full rounded-2xl" />
            ) : lines.length ? (
              <article className="paper rounded-2xl border border-line bg-bg px-6 pb-8 pt-3 text-lg leading-relaxed text-ink sm:px-12" data-scene-text>
                {lines.map((l, i) => (
                  <SceneLine key={i} line={l} />
                ))}
              </article>
            ) : (
              <p className="card p-6 text-center">{t('libraryNoText')}</p>
            )}
            <p className="text-center text-sm text-dim">{t('libraryNotice')}</p>
          </>
        )}
      </Page>
    </>
  );
}
