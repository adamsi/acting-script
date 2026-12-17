// The app listens to the actor saying their line ("listen" play mode).
// The microphone is opened only while it is the actor's turn. Speech is found by its loudness; when the
// actor pauses, what was recorded so far is sent to the server, which turns it into text (Gemini), and the
// text is compared with the line. When the line has been said, the scene goes on.

/** Hebrew vowel marks and cantillation, removed before comparing words. */
const MARKS = /[\u0591-\u05C7]/g;

/** The words of a text, ready to compare: no vowel marks, punctuation or case. */
export function words(text: string): string[] {
  return text
    .replace(MARKS, '')
    .replace(/[׳'"״`]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Letters that are joined to the front of a Hebrew word (and, the, that, in, to, from, as). */
const PREFIX = /^[והשבלמכ]/;

function editDistanceAtMost1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Two words count as the same when they are, up to a joined prefix letter or (in longer words) one letter. */
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length > 1 && b.length > 1 && (a.replace(PREFIX, '') === b || b.replace(PREFIX, '') === a)) return true;
  return Math.min(a.length, b.length) >= 4 && editDistanceAtMost1(a, b);
}

export interface Match {
  /** how many of the line's words were heard, in order */
  matched: number;
  /** how far into the line the actor got: the number of words up to the last one heard */
  reached: number;
  /** the line has been said */
  done: boolean;
}

/** Compares what was heard with the line the actor is saying. */
export function matchLine(expected: string, heard: string): Match {
  const e = words(expected);
  const h = words(heard);
  if (!e.length) return { matched: 0, reached: 0, done: true };
  // Longest run of the line's words heard in order (longest common subsequence), remembering where it ends.
  const dp: number[][] = Array.from({ length: e.length + 1 }, () => new Array(h.length + 1).fill(0));
  for (let i = 1; i <= e.length; i++)
    for (let j = 1; j <= h.length; j++)
      dp[i][j] = sameWord(e[i - 1], h[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const matched = dp[e.length][h.length];
  // the last word of the line that is part of that run
  let reached = 0;
  for (let i = e.length, j = h.length; i > 0 && j > 0; ) {
    if (sameWord(e[i - 1], h[j - 1]) && dp[i][j] === dp[i - 1][j - 1] + 1) {
      reached = Math.max(reached, i);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  // Said: most of the words, and up to (nearly) the end of the line. A long line forgives a word or two at the end.
  const tail = e.length >= 8 ? 2 : e.length >= 4 ? 1 : 0;
  const done = matched >= Math.ceil(e.length * 0.6) && reached >= e.length - tail;
  return { matched, reached, done };
}

// ---------- microphone ----------

const RATE = 16000;
/** The longest stretch kept for one line; the line is sent again from the start at every pause. */
const MAX_SECONDS = 55;
/** Speech louder than this (root mean square of the samples) counts as talking. */
const MIN_LEVEL = 0.012;
/** Silence after talking that counts as a pause. */
const PAUSE_MS = 900;

function wav(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(out.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  return out;
}

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export interface Mic {
  /** what was recorded since the microphone opened, as base64 WAV */
  take(): string;
  stop(): void;
}

/**
 * Opens the microphone. `onLevel` gets the loudness about 10 times a second; `onPause` is called each time
 * the actor stops talking for a moment after saying something.
 */
export async function openMic(onPause: () => void, onLevel: (level: number) => void): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  await ctx.resume().catch(() => {});
  const source = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(node);
  node.connect(mute);
  mute.connect(ctx.destination);

  const step = ctx.sampleRate / RATE;
  const chunks: Float32Array[] = [];
  let length = 0;
  let talked = false;
  let quietSince = 0;
  let lastLevel = 0;
  node.onaudioprocess = (ev) => {
    const input = ev.inputBuffer.getChannelData(0);
    // loudness of this block
    let sum = 0;
    for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
    const level = Math.sqrt(sum / input.length);
    // down to 16 kHz, averaging the samples in each step
    if (length < MAX_SECONDS * RATE) {
      const out = new Float32Array(Math.floor(input.length / step));
      for (let o = 0; o < out.length; o++) {
        const a = Math.floor(o * step);
        const b = Math.min(input.length, Math.floor((o + 1) * step));
        let s = 0;
        for (let i = a; i < b; i++) s += input[i];
        out[o] = s / Math.max(1, b - a);
      }
      chunks.push(out);
      length += out.length;
    }
    const now = performance.now();
    if (level >= MIN_LEVEL) {
      talked = true;
      quietSince = 0;
    } else if (talked) {
      if (!quietSince) quietSince = now;
      else if (now - quietSince >= PAUSE_MS) {
        talked = false;
        quietSince = 0;
        onPause();
      }
    }
    if (now - lastLevel > 90) {
      lastLevel = now;
      onLevel(Math.min(1, level / 0.12));
    }
  };

  return {
    take() {
      const all = new Float32Array(length);
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      return base64(wav(all));
    },
    stop() {
      node.onaudioprocess = null;
      source.disconnect();
      node.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    },
  };
}
