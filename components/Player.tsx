'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { api, clipStart, clipUrl, getAudio, playSilence, spokenOf } from '@/lib/client';
import { gapSeconds, reduce, speechPace, start, waits, type Kind, type PlayerEvent, type PState } from '@/lib/player';
import { matchLine, openMic, type Mic } from '@/lib/listen';
import { segments, wordsSpoken } from '@/lib/text';
import { ActionTag } from './ui';
import type { Line, Script } from '@/lib/types';

/**
 * One speech as printed in a script. `spoken` words are shown in full ink and the rest lighter
 * (a speech being said); with `spoken` undefined the whole speech is in ink.
 */
function LineText({ text, spoken, activeRef }: { text: string; spoken?: number; activeRef?: React.Ref<HTMLSpanElement> }) {
  const { segs } = useMemo(() => segments(text), [text]);
  const plain = spoken === undefined;
  return (
    <>
      {segs.map((s, i) =>
        s.dir ? (
          <span key={i} className="text-[0.85em] italic opacity-70">
            {s.t}
          </span>
        ) : s.n < 0 ? (
          <span key={i}>{s.t}</span>
        ) : (
          <span key={i} ref={!plain && s.n === spoken - 1 ? activeRef : undefined} className={plain || s.n < spoken ? 'transition-colors' : 'opacity-40 transition-colors'}>
            {s.t}
          </span>
        )
      )}
    </>
  );
}

/** A hidden speech (memorize mode): its first word, then a line to write on for every other word. */
function Blanks({ text }: { text: string }) {
  const w = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {w[0]}{' '}
      {w.slice(1).map((x, i) => (
        <span key={i} className="me-2 inline-block h-[1.1em] border-b-2 border-current align-baseline" style={{ width: `${Math.min(8, x.length) * 0.55}em` }} />
      ))}
    </>
  );
}

/** A speech in the actor's own part, marked as with a highlighter. */
const Marker = ({ children, faint }: { children: React.ReactNode; faint?: boolean }) => (
  <span className={`box-decoration-clone px-0.5 text-[#1a1300] ${faint ? 'bg-mine/30' : 'bg-mine'}`}>{children}</span>
);

export default function Player({
  script,
  from,
  memorize,
  rate,
  onExit,
}: {
  script: Script;
  from: number;
  memorize: boolean;
  rate: number;
  onExit: () => void;
}) {
  const { t } = useI18n();
  const lines = script.lines;
  const nameOf = useMemo(() => new Map(script.characters.map((c) => [c.id, c.name])), [script.characters]);
  const mode = script.play_mode || 'tap';
  const stopsForMe = waits(mode);
  const kinds = useMemo<Kind[]>(
    () =>
      lines.map((l) => {
        const mine = l.character_id === script.my_character_id;
        // A line with nothing to say is a short beat; only a mode that waits for the actor still stops on it.
        if (!spokenOf(l) && !(mine && stopsForMe)) return 'silent';
        return mine ? 'mine' : 'other';
      }),
    [lines, script.my_character_id, stopsForMe]
  );
  /** how fast this scene is spoken: sets the silence left for a line that is not played */
  const pace = useMemo(() => speechPace(lines.filter((l) => l.has_audio).map((l) => ({ text: spokenOf(l), timings: l.timings }))), [lines]);
  const gapOf = (l: Line) => gapSeconds(spokenOf(l), l.has_audio ? l.timings : null, pace);

  const [st, setSt] = useState<PState>(() => start(kinds, from, mode));
  const [paused, setPaused] = useState(false);
  const [spoken, setSpoken] = useState(0);
  const [revealed, setRevealed] = useState(false);
  /** listen mode: how far into my line I got, the microphone's loudness, and whether it could not open */
  const [heard, setHeard] = useState(0);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState('');
  /** the line whose recording could not be played */
  const [failedIdx, setFailedIdx] = useState(-1);
  const activeWord = useRef<HTMLSpanElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);

  const dispatch = useCallback(
    (ev: PlayerEvent) => {
      setPaused(false);
      setSt((s) => reduce(kinds, s, ev, mode));
    },
    [kinds, mode]
  );

  // Drive audio / silent beats from the state machine.
  useEffect(() => {
    const a = getAudio();
    setSpoken(0);
    setHeard(0);
    setRevealed(false);

    if (st.phase === 'pausing') {
      // A beat for a stage direction; played straight through, the length of a line that is not played.
      return playSilence(kinds[st.idx] === 'silent' ? 1.2 : gapOf(lines[st.idx]), () => dispatch('ended'));
    }
    if (st.phase !== 'speaking') return;
    setFailedIdx(-1);

    const line = lines[st.idx];
    const count = segments(line.text).count;
    let cancelled = false;
    let raf = 0;
    const fail = () => {
      if (cancelled) return;
      setFailedIdx(st.idx);
      dispatch('fail');
    };
    const onEnded = () => !cancelled && dispatch('ended');
    const tick = () => {
      if (cancelled) return;
      setSpoken(wordsSpoken(line.timings, count, a.currentTime, a.duration));
      raf = requestAnimationFrame(tick);
    };
    (async () => {
      try {
        if (!line.has_audio) throw new Error('no audio');
        const url = await clipUrl(line);
        if (cancelled) return;
        a.src = url;
        a.playbackRate = rate;
        const skip = clipStart(line);
        if (skip) a.currentTime = skip; // jump over the silence at the start of the recording
        a.addEventListener('ended', onEnded);
        a.addEventListener('error', fail);
        await a.play();
        raf = requestAnimationFrame(tick);
      } catch {
        fail();
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('error', fail);
      a.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.nonce]);

  // Listen mode: on my line, listen until I have said it, then go on. A tap still works.
  const listening = mode === 'listen' && st.phase === 'waiting' && kinds[st.idx] === 'mine' && !paused;
  useEffect(() => {
    if (!listening) return;
    const line = lines[st.idx];
    const expected = spokenOf(line);
    let mic: Mic | null = null;
    let closed = false;
    let busy = false;
    let again = false;
    /** the server cannot turn speech into text: a pause after talking ends the line */
    let byPauseOnly = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      dispatch('tap');
    };
    const check = async () => {
      if (closed || !mic) return;
      if (byPauseOnly) return finish();
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        const { text } = await api<{ text: string }>('/listen', { method: 'POST', body: JSON.stringify({ audio: mic.take(), expected }) });
        if (closed) return;
        const m = matchLine(expected, text);
        setHeard(m.reached);
        if (m.done) return finish();
      } catch (e) {
        // Not set up, or the service failed: fall back to going on when the actor pauses.
        byPauseOnly = true;
        if ((e as { code?: string }).code !== 'not_configured') console.warn('listen failed', e);
        return finish();
      } finally {
        busy = false;
      }
      if (again) {
        again = false;
        check();
      }
    };
    setMicError('');
    openMic(check, setLevel).then(
      (m) => (closed ? m.stop() : (mic = m)),
      () => !closed && setMicError(t('micBlocked'))
    );
    return () => {
      closed = true;
      mic?.stop();
      setLevel(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, st.nonce]);

  // Pause / resume the current clip.
  useEffect(() => {
    if (st.phase === 'waiting' || st.phase === 'done') return;
    const a = getAudio();
    if (paused) a.pause();
    else if (a.paused && a.currentTime > 0 && !a.ended) a.play().catch(() => {});
  }, [paused, st.phase]);

  // Preload upcoming clips, remember position.
  useEffect(() => {
    let n = 0;
    for (let i = st.idx + 1; i < lines.length && n < 2; i++) {
      if ((kinds[i] === 'other' || (kinds[i] === 'mine' && mode === 'loop_both')) && lines[i].has_audio) {
        clipUrl(lines[i]).catch(() => {});
        n++;
      }
    }
    api(`/scripts/${script.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ last_line_idx: st.idx >= lines.length ? 0 : st.idx }),
    }).catch(() => {});
  }, [st.idx, kinds, lines, script.id, mode]);

  // Keep the screen awake while rehearsing.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const req = () =>
      (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => {});
    req();
    const onVis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  const tap = useCallback(() => {
    if (st.phase === 'done') return;
    if (paused) setPaused(false);
    else dispatch('tap');
  }, [st.phase, paused, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        tap();
      } else if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tap, onExit]);

  // The page scrolls with the scene: the current speech stays in the upper third of the screen.
  useEffect(() => {
    const box = page.current;
    const el = current.current;
    if (!box || !el) return;
    box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight * 0.28), behavior: 'smooth' });
  }, [st.idx]);

  // In a long speech, follow the word being said once it nears the bottom of the screen.
  useEffect(() => {
    const box = page.current;
    const w = activeWord.current;
    if (!box || !w) return;
    const r = w.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.bottom > b.bottom - 60) box.scrollBy({ top: r.bottom - b.top - box.clientHeight * 0.4, behavior: 'smooth' });
  }, [spoken]);

  const done = st.phase === 'done';
  const line: Line | undefined = lines[st.idx];
  const mine = !!line && kinds[st.idx] === 'mine';
  /** my line, and I am the one saying it (not the app) */
  const myTurn = mine && st.phase !== 'speaking';
  const failed = failedIdx === st.idx && st.phase !== 'speaking';
  /** memorize mode hides my lines that are not said yet; the one I am on can be peeked at */
  const hides = memorize && mode !== 'loop_both';
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  const hint = done
    ? ''
    : paused
      ? t('paused')
      : myTurn
        ? mode === 'listen'
          ? micError || t('listeningToYou')
          : mode === 'tap'
            ? `${t('tapWhenDone')} (${t('tapWhenDoneKb')})`
            : t('sayYourLine')
        : failed
          ? t(stopsForMe ? 'noRecording' : 'noRecordingLoop')
          : t('tapToSkip');

  const buttons: [string, string, () => void, boolean][] = [
    ['⏮', t('prevLine'), () => dispatch('back'), st.idx === 0],
    [paused ? '▶' : '⏸', paused ? t('resume') : t('pause'), () => setPaused((p) => !p), st.phase === 'waiting' && mode === 'tap'],
  ];
  if (hides && myTurn && !revealed) buttons.push(['👁', t('peek'), () => setRevealed(true), false]);
  if (mode === 'listen' && myTurn) buttons.push(['⏭', t('doneLine'), () => dispatch('tap'), false]);

  return (
    <div className="paper fixed inset-0 z-40 flex select-none flex-col bg-bg text-ink" onClick={tap} data-phase={st.phase} data-idx={st.idx} data-mode={mode}>
      <div className="flex h-12 items-center justify-between gap-3 border-b border-line px-4 text-sm text-dim">
        <button className="-ms-2 flex h-10 w-10 items-center justify-center text-xl text-ink" aria-label={t('exit')} onClick={stop(onExit)}>
          ✕
        </button>
        <span className="truncate" dir="auto">
          {script.title}
        </span>
        <span dir="ltr">
          {Math.min(st.idx + 1, lines.length)}/{lines.length}
        </span>
      </div>
      <div className="h-[3px] bg-card2">
        <div className="h-full bg-ink transition-all" style={{ width: `${(Math.min(st.idx, lines.length) / lines.length) * 100}%` }} />
      </div>

      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
          <p className="text-4xl font-bold">{t('theEnd')}</p>
          <button className="btn btn-primary w-full max-w-xs text-xl" onClick={stop(() => setSt((s) => ({ ...start(kinds, 0, mode), nonce: s.nonce + 1 })))}>
            ↻ {t('again')}
          </button>
          <button className="btn w-full max-w-xs text-xl" onClick={stop(onExit)}>
            {t('exit')}
          </button>
        </div>
      ) : (
        <div ref={page} className="relative flex-1 overflow-y-auto">
          <div className="mx-auto max-w-xl px-6 pb-[60vh] pt-6 text-[1.25rem] leading-[1.6] sm:text-[1.4rem]" aria-live="polite">
            {script.title && <p className="mb-5 text-center font-bold underline" dir="auto">{script.title}</p>}
            {lines.map((l, i) => {
              const isCur = i === st.idx;
              const past = i < st.idx;
              const lineMine = l.character_id === script.my_character_id;
              const said = spokenOf(l);
              const tone = past || isCur ? '' : 'opacity-35';
              const bar = isCur ? 'relative before:absolute before:-start-3 before:top-1 before:bottom-1 before:w-1 before:rounded-full before:bg-ink' : '';
              // A stage direction on its own: written across the page, like the script.
              if (!said && !lineMine)
                return (
                  <div key={l.id} ref={isCur ? current : undefined} className={`mb-5 text-[0.9em] ${tone} ${bar}`} dir="auto">
                    {l.text.replace(/^[(\[]\s*|\s*[)\]]$/g, '')}
                  </div>
                );
              let body: React.ReactNode;
              if (hides && lineMine && !past && !(isCur && revealed)) body = <Blanks text={said || l.text} />;
              else if (isCur && st.phase === 'speaking') body = <LineText text={l.text} spoken={spoken} activeRef={activeWord} />;
              else if (isCur && mode === 'listen' && lineMine) body = <LineText text={l.text} spoken={heard} />;
              else body = <LineText text={l.text} />;
              return (
                <div key={l.id} ref={isCur ? current : undefined} className={`mb-5 ${tone} ${bar}`}>
                  <p className="ms-10 font-bold" dir="auto">
                    {nameOf.get(l.character_id)}
                  </p>
                  <p className="ms-4" dir="auto">
                    {lineMine ? <Marker faint={!past && !isCur}>{body}</Marker> : body}
                    {lineMine && <ActionTag action={l.action} />}
                  </p>
                  {isCur && lineMine && st.phase === 'pausing' && (
                    // The time left to say my line before the scene goes on.
                    <div className="ms-4 mt-2 h-1.5 overflow-hidden rounded-full bg-card2" dir="ltr" aria-hidden>
                      <div
                        key={st.nonce}
                        className="gap-bar h-full rounded-full bg-ink"
                        style={{ animationDuration: `${gapOf(l)}s`, animationPlayState: paused ? 'paused' : 'running' }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!done && (
        <div className="border-t border-line bg-bg px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <p className={`flex items-center justify-center gap-2 pb-2 text-center text-base ${myTurn && !paused ? 'font-semibold' : 'text-dim'}`}>
            {listening && !micError && (
              <span className="flex h-5 items-center gap-[3px]" aria-hidden>
                {[0.5, 0.9, 0.65, 1, 0.75].map((f, i) => (
                  <i key={i} className="w-1 rounded-full bg-ink transition-[height] duration-100" style={{ height: `${Math.max(4, level * f * 20)}px` }} />
                ))}
              </span>
            )}
            {hint}
          </p>
          <div className="mx-auto flex max-w-xl gap-2">
            {buttons.map(([icon, label, fn, disabled], i) => (
              <button key={i} className="btn min-h-14 flex-1 flex-col gap-0 px-1 text-sm" onClick={stop(fn)} disabled={disabled}>
                <span className="text-lg leading-none" aria-hidden>{icon}</span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
