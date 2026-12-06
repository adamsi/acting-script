'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { MAX_FEEDBACK, type FeedbackKind } from '@/lib/feedback-types';
import { errorText, useI18n } from '@/lib/i18n';

/** The foot of every page: report a fault, or suggest an improvement. Both go to the admins. */
export function FeedbackFooter() {
  const { t } = useI18n();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  return (
    <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-line pt-5 text-dim" data-feedback-footer>
      <button className="underline-offset-4 hover:text-ink hover:underline" onClick={() => setKind('bug')}>
        {t('fbBug')}
      </button>
      <span aria-hidden>·</span>
      <button className="underline-offset-4 hover:text-ink hover:underline" onClick={() => setKind('idea')}>
        {t('fbIdea')}
      </button>
      {kind && <FeedbackDialog kind={kind} onClose={() => setKind(null)} />}
    </footer>
  );
}

function FeedbackDialog({ kind, onClose }: { kind: FeedbackKind; onClose: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'' | 'sending' | 'sent'>('');
  const [error, setError] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function send() {
    setError('');
    setState('sending');
    try {
      await api('/feedback', { method: 'POST', body: JSON.stringify({ kind, message, page: path }) });
      setState('sent');
    } catch (e) {
      setError(errorText(e, t));
      setState('');
    }
  }

  const title = kind === 'bug' ? t('fbBug') : t('fbIdea');
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 text-start text-ink sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title} onClick={onClose}>
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-t-2xl border border-line bg-bg p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        {state === 'sent' ? (
          <>
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/15 text-3xl text-emerald-500" aria-hidden>
                ✓
              </span>
              <p className="text-2xl font-bold">{t('fbThanks')}</p>
              <p className="text-dim">{t('fbThanksDesc')}</p>
            </div>
            <button className="btn btn-primary text-xl" onClick={onClose}>
              {t('fbClose')}
            </button>
          </>
        ) : (
          <>
            <div>
              <h2 className="text-2xl font-bold">{title}</h2>
              <p className="mt-1 text-dim">{kind === 'bug' ? t('fbBugDesc') : t('fbIdeaDesc')}</p>
            </div>
            <textarea
              ref={box}
              className="field min-h-36 w-full resize-none py-3 text-lg leading-relaxed"
              dir="auto"
              maxLength={MAX_FEEDBACK}
              value={message}
              aria-label={title}
              placeholder={kind === 'bug' ? t('fbBugPlaceholder') : t('fbIdeaPlaceholder')}
              onChange={(e) => setMessage(e.target.value)}
            />
            {error && (
              <p className="text-red-400" role="alert">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button className="btn flex-1" onClick={onClose} disabled={state === 'sending'}>
                {t('fbCancel')}
              </button>
              <button className="btn btn-primary flex-[2] text-xl" disabled={message.trim().length < 3 || state === 'sending'} onClick={send}>
                {state === 'sending' ? t('fbSending') : t('fbSend')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
