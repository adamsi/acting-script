'use client';
import { Rubik } from 'next/font/google';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { AUDITION_CSS, AUDITION_SLIDES } from '@/lib/audition-slides';
import { useI18n } from '@/lib/i18n';
import { Chevron, Page, TopBar } from '@/components/ui';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['400', '500', '700', '900'], variable: '--font-rubik' });

const W = 1080;
const H = 1350;

/** The "how to film an audition" guide: the studio's carousel, swiped like on Instagram. */
export default function AuditionPage() {
  const { t } = useI18n();
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const n = Math.max(0, Math.min(AUDITION_SLIDES.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(index + 1);
      if (e.key === 'ArrowRight') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index]);

  // only the slide on screen plays its video
  useEffect(() => {
    track.current?.querySelectorAll('video').forEach((v) => {
      const on = v.closest('[data-slide]')?.getAttribute('data-slide') === String(index);
      if (on) void v.play().catch(() => {});
      else v.pause();
    });
  }, [index, width]);

  // the last slide's pink button shares the guide
  const [copied, setCopied] = useState(false);
  const onClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!(e.target as HTMLElement).closest('[data-share]')) return;
      const url = `${window.location.origin}/audition`;
      const text = 'מדריך לצילום אודישן (Self tape) מסטודיו צ׳בק';
      if (navigator.share) {
        void navigator.share({ title: t('toolAudition'), text, url }).catch(() => {});
      } else {
        void navigator.clipboard?.writeText(`${text}\n${url}`).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        });
      }
    },
    [t],
  );

  const scale = width / W;
  const last = AUDITION_SLIDES.length - 1;

  return (
    <>
      <TopBar title={t('toolAudition')} back="/" />
      <Page>
        <style>{AUDITION_CSS}</style>
        <div
          ref={track}
          dir="ltr"
          onScroll={onScroll}
          onClick={onClick}
          className={`${rubik.variable} flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl shadow-lg shadow-black/30 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
          aria-roledescription="carousel"
          aria-label={t('toolAudition')}
        >
          {AUDITION_SLIDES.map((s, i) => (
            <section
              key={i}
              data-slide={i}
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${AUDITION_SLIDES.length}: ${s.title}`}
              className="relative w-full shrink-0 snap-start overflow-hidden bg-[#121212]"
              style={{ height: width ? H * scale : undefined, aspectRatio: width ? undefined : `${W} / ${H}` }}
            >
              {width > 0 && (
                <div
                  style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left', position: 'absolute', top: 0, left: 0 }}
                  dangerouslySetInnerHTML={{ __html: s.html }}
                />
              )}
            </section>
          ))}
        </div>

        {copied && (
          <p className="text-center font-semibold text-emerald-500" role="status">
            הקישור הועתק – אפשר להדביק ולשלוח
          </p>
        )}

        <div className="flex items-center justify-between gap-3" dir="rtl">
          <button type="button" className="btn" onClick={() => go(index - 1)} disabled={index === 0} aria-label="השקף הקודם">
            <Chevron back />
            הקודם
          </button>
          <div className="text-center">
            <div className="font-bold" dir="ltr">
              {index + 1} / {AUDITION_SLIDES.length}
            </div>
            <div className="text-dim text-sm">{AUDITION_SLIDES[index]?.title}</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => go(index + 1)} disabled={index === last} aria-label="השקף הבא">
            הבא
            <Chevron />
          </button>
        </div>

        <nav className="flex flex-wrap justify-center gap-2" dir="rtl" aria-label="כל השקפים">
          {AUDITION_SLIDES.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-current={i === index}
              className={`rounded-full border px-3 py-1 text-sm ${i === index ? 'border-brand bg-brand/15 text-brand font-bold' : 'border-line text-dim'}`}
            >
              {i + 1}. {s.title}
            </button>
          ))}
        </nav>
      </Page>
    </>
  );
}
