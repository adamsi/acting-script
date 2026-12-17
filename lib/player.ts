// Pure rehearsal state machine. The UI plays audio / waits for taps according to `phase`.
import type { PlayMode } from './types';

/** mine: the actor speaks it. other: the app speaks it. silent: nothing to speak (only a stage direction). */
export type Kind = 'mine' | 'other' | 'silent';
/**
 * speaking: app audio is playing. waiting: waiting for the actor (a tap, or in listen mode their voice).
 * pausing: a silence (a short beat, or, when played straight through, the time of a line nobody plays).
 */
export type Phase = 'speaking' | 'waiting' | 'pausing' | 'done';
export type PlayerEvent = 'tap' | 'ended' | 'fail' | 'back' | 'cue';

export interface PState {
  idx: number;
  phase: Phase;
  /** bumps on every transition so effects re-run even when idx is unchanged (replay) */
  nonce: number;
}

function at(kinds: Kind[], idx: number, nonce: number, mode: PlayMode): PState {
  if (idx >= kinds.length) return { idx: kinds.length, phase: 'done', nonce };
  const i = Math.max(0, idx);
  const k = kinds[i];
  // My own line: wait for me (a tap or my voice), or, played straight through, play it / leave a silence of its length.
  const mine: Phase = waits(mode) ? 'waiting' : mode === 'loop_both' ? 'speaking' : 'pausing';
  return { idx: i, phase: k === 'mine' ? mine : k === 'other' ? 'speaking' : 'pausing', nonce };
}

/** The modes that stop on the actor's lines until the actor is done. */
export const waits = (mode: PlayMode) => mode === 'tap' || mode === 'listen';

export function start(kinds: Kind[], from = 0, mode: PlayMode = 'tap'): PState {
  return at(kinds, from, 1, mode);
}

export function reduce(kinds: Kind[], s: PState, ev: PlayerEvent, mode: PlayMode = 'tap'): PState {
  const n = s.nonce + 1;
  const next = s.idx + 1;
  switch (ev) {
    case 'tap':
      // On my line: "I finished". On another character's line: skip it.
      return s.phase === 'done' ? s : at(kinds, next, n, mode);
    case 'ended':
      // Audio / silence finished. Never auto-advances past a line that waits for the actor's tap.
      return s.phase === 'speaking' || s.phase === 'pausing' ? at(kinds, next, n, mode) : s;
    case 'fail':
      // Audio could not play: show the text and wait for a tap instead of getting stuck.
      // Played straight through it is hands free, so it leaves a silence of the line's length and goes on.
      return s.phase === 'speaking' ? { ...s, phase: waits(mode) ? 'waiting' : 'pausing', nonce: n } : s;
    case 'back':
      return at(kinds, s.idx - 1, n, mode);
    case 'cue': {
      // Replay the last line spoken by the app (the actor's cue).
      let i = s.phase === 'speaking' ? s.idx : s.idx - 1;
      while (i >= 0 && kinds[i] !== 'other') i--;
      return i < 0 ? s : at(kinds, i, n, mode);
    }
  }
}

type Timings = number[][] | null | undefined;

/** How long the speech in a recording is, from its word timings (0 when unknown). */
export function spokenSeconds(timings: Timings): number {
  if (!timings?.length) return 0;
  return Math.max(0, timings[timings.length - 1][1] - timings[0][0]);
}

/** Seconds per character of ordinary speech, when the scene has no recordings to measure. */
const DEFAULT_PACE = 0.075;

/** Seconds per character in this scene, measured on its recordings. */
export function speechPace(recorded: { text: string; timings: Timings }[]): number {
  let chars = 0;
  let seconds = 0;
  for (const r of recorded) {
    const s = spokenSeconds(r.timings);
    if (!s || !r.text.length) continue;
    chars += r.text.length;
    seconds += s;
  }
  return chars >= 40 ? Math.min(0.15, Math.max(0.04, seconds / chars)) : DEFAULT_PACE;
}

/**
 * The silence left for a line the actor says themselves: as long as the line (its recording when there
 * is one, otherwise its text at the scene's pace), with a little room to start and finish.
 */
export function gapSeconds(text: string, timings: Timings, pace: number): number {
  const speech = spokenSeconds(timings) || text.length * pace;
  return Math.min(180, Math.max(1.5, speech * 1.15 + 0.5));
}
