import { describe, expect, it } from 'vitest';
import { gapSeconds, reduce, speechPace, spokenSeconds, start, type Kind, type PlayerEvent, type PState } from '../lib/player';
import { segments, spokenText, wordsSpoken } from '../lib/text';

const run = (kinds: Kind[], s: PState, ...evs: PlayerEvent[]) => evs.reduce((st, ev) => reduce(kinds, st, ev), s);

describe('player state machine', () => {
  it('waits immediately when the scene opens with my line', () => {
    const s = start(['mine', 'other'], 0);
    expect(s).toMatchObject({ idx: 0, phase: 'waiting' });
    expect(reduce(['mine', 'other'], s, 'ended')).toBe(s); // stray audio event never advances my line
    expect(reduce(['mine', 'other'], s, 'tap')).toMatchObject({ idx: 1, phase: 'speaking' });
  });

  it('speaks consecutive other lines automatically and stops at mine', () => {
    const k: Kind[] = ['other', 'other', 'mine', 'mine', 'other'];
    let s = start(k);
    expect(s.phase).toBe('speaking');
    s = run(k, s, 'ended');
    expect(s).toMatchObject({ idx: 1, phase: 'speaking' });
    s = run(k, s, 'ended');
    expect(s).toMatchObject({ idx: 2, phase: 'waiting' });
    s = run(k, s, 'tap');
    expect(s).toMatchObject({ idx: 3, phase: 'waiting' }); // consecutive lines of mine: one tap each
    s = run(k, s, 'tap');
    expect(s).toMatchObject({ idx: 4, phase: 'speaking' });
    s = run(k, s, 'ended');
    expect(s.phase).toBe('done');
  });

  it('ends after my last line and ignores taps when done', () => {
    const k: Kind[] = ['other', 'mine'];
    const s = run(k, start(k), 'ended', 'tap');
    expect(s.phase).toBe('done');
    expect(reduce(k, s, 'tap')).toBe(s);
  });

  it('tap while the app speaks skips the line', () => {
    const k: Kind[] = ['other', 'other', 'mine'];
    expect(run(k, start(k), 'tap')).toMatchObject({ idx: 1, phase: 'speaking' });
  });

  it('falls back to waiting when audio fails, then continues on tap', () => {
    const k: Kind[] = ['other', 'mine'];
    const s = run(k, start(k), 'fail');
    expect(s).toMatchObject({ idx: 0, phase: 'waiting' });
    expect(run(k, s, 'tap')).toMatchObject({ idx: 1, phase: 'waiting' });
  });

  it('passes over direction-only lines with a silent beat', () => {
    const k: Kind[] = ['silent', 'mine'];
    const s = start(k);
    expect(s.phase).toBe('pausing');
    expect(run(k, s, 'ended')).toMatchObject({ idx: 1, phase: 'waiting' });
  });

  it('replays the last cue and goes back a line', () => {
    const k: Kind[] = ['other', 'mine', 'mine'];
    const s = run(k, start(k), 'ended', 'tap'); // at idx 2, waiting
    expect(run(k, s, 'cue')).toMatchObject({ idx: 0, phase: 'speaking' });
    expect(run(k, s, 'back')).toMatchObject({ idx: 1, phase: 'waiting' });
    expect(run(k, start(k), 'back')).toMatchObject({ idx: 0 });
    const first = start(['mine', 'other']);
    expect(reduce(['mine', 'other'], first, 'cue')).toBe(first); // no cue before the first line
  });

  it('starts from any line and bumps the nonce on every transition', () => {
    const k: Kind[] = ['other', 'mine', 'other'];
    const s = start(k, 1);
    expect(s).toMatchObject({ idx: 1, phase: 'waiting' });
    expect(run(k, s, 'cue', 'cue').nonce).toBe(s.nonce + 2);
  });
});

describe('text helpers', () => {
  it('removes stage directions from spoken text', () => {
    expect(spokenText('(מוחא כפיים) ארבעה ימים. (פאוזה) לא.')).toBe('ארבעה ימים. לא.');
    expect(spokenText('(בכעס)')).toBe('');
  });
  it('numbers spoken words only', () => {
    const { segs, count } = segments('(פאוזה) אנחנו לא פה - כדי לשפוט.');
    expect(count).toBe(5);
    expect(segs[0]).toMatchObject({ dir: true, n: -1 });
    expect(segs.filter((s) => s.n >= 0).map((s) => s.t)).toEqual(['אנחנו', 'לא', 'פה', 'כדי', 'לשפוט.']);
  });
  it('tracks progress from timings or falls back to proportion', () => {
    const timings = [[0, 0.4], [0.5, 0.9], [1, 1.5]];
    expect(wordsSpoken(timings, 3, 0.6, 2)).toBe(2);
    expect(wordsSpoken(timings, 4, 1, 2)).toBe(2); // mismatch: proportional
    expect(wordsSpoken(null, 4, 0, 0)).toBe(0);
  });
});

import { normalizeHebrew } from '../lib/pronounce';

describe('text sent to the speech engine', () => {
  it('turns ASCII apostrophes inside Hebrew words into geresh / gershayim', () => {
    expect(normalizeHebrew("ג'סי וצה\"ל, it's")).toBe('ג׳סי וצה״ל, it\'s');
  });
});

import { PDFDocument, StandardFonts } from 'pdf-lib';
import { assertFileSize, assertPdfSize, assertWordCount, countWords, EXTENDED_LIMITS, MAX_FILE_BYTES, scriptLimitsFor, STANDARD_LIMITS } from '../lib/limits';

describe('upload limits', () => {
  const pdf = async (pages: number, wordsPerPage = 0) => {
    const d = await PDFDocument.create();
    const font = await d.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < pages; i++) {
      const page = d.addPage([2000, 2000]);
      // tiny text: a huge number of words on one page
      for (let w = 0, y = 1990; w < wordsPerPage; w += 200, y -= 3)
        page.drawText(Array(Math.min(200, wordsPerPage - w)).fill('word').join(' '), { x: 5, y, size: 2, font });
    }
    return Buffer.from(await d.save());
  };
  it('accepts a script of exactly the page limit and rejects one page more', async () => {
    await expect(assertPdfSize(await pdf(10), STANDARD_LIMITS)).resolves.toBeUndefined();
    await expect(assertPdfSize(await pdf(11), STANDARD_LIMITS)).rejects.toMatchObject({ code: 'script_too_long', status: 413 });
    await expect(assertPdfSize(await pdf(30), EXTENDED_LIMITS)).resolves.toBeUndefined();
    await expect(assertPdfSize(await pdf(31), EXTENDED_LIMITS)).rejects.toMatchObject({ code: 'script_too_long' });
  });
  it('rejects a single page crammed with too many words', async () => {
    await expect(assertPdfSize(await pdf(1, 3000), STANDARD_LIMITS)).resolves.toBeUndefined();
    await expect(assertPdfSize(await pdf(1, 6000), STANDARD_LIMITS)).rejects.toMatchObject({ code: 'script_too_long' });
    await expect(assertPdfSize(await pdf(1, 6000), EXTENDED_LIMITS)).resolves.toBeUndefined();
  }, 30000);
  it('rejects an unreadable PDF', async () => {
    await expect(assertPdfSize(Buffer.from('nope'), STANDARD_LIMITS)).rejects.toMatchObject({ code: 'bad_file' });
  });
  it('counts words, also when the spaces between them were lost', () => {
    expect(countWords('שלום לך עולם')).toBe(3);
    expect(countWords('א'.repeat(500))).toBe(100);
    expect(() => assertWordCount(Array(4000).fill('מה').join(' '), STANDARD_LIMITS)).not.toThrow();
    expect(() => assertWordCount(Array(4001).fill('מה').join(' '), STANDARD_LIMITS)).toThrow();
  });
  it('gives the longer limit only to a verified email on the list', () => {
    const list = 'Owner@Example.com, second@example.com';
    expect(STANDARD_LIMITS).toEqual({ maxPages: 10, maxWords: 4000 });
    expect(EXTENDED_LIMITS).toEqual({ maxPages: 30, maxWords: 12000 });
    expect(scriptLimitsFor('owner@example.com', list)).toBe(EXTENDED_LIMITS);
    expect(scriptLimitsFor(' SECOND@example.com ', list)).toBe(EXTENDED_LIMITS);
    expect(scriptLimitsFor('other@example.com', list)).toBe(STANDARD_LIMITS);
    expect(scriptLimitsFor(null, list)).toBe(STANDARD_LIMITS); // no verified email
    expect(scriptLimitsFor('owner@example.com', undefined)).toBe(STANDARD_LIMITS); // setting not configured
    expect(scriptLimitsFor('', ',,')).toBe(STANDARD_LIMITS);
  });
  it('limits file size', () => {
    expect(() => assertFileSize(MAX_FILE_BYTES)).not.toThrow();
    expect(() => assertFileSize(MAX_FILE_BYTES + 1)).toThrow();
  });
});

import { buildChubbuckDocx } from '../lib/chubbuck';

describe('Chubbuck worksheet', () => {
  it('builds a Word file with one table row per speech', async () => {
    const file = await buildChubbuckDocx({
      title: 'סצנה',
      author: '',
      lines: [
        { speaker: 'דנה', text: 'שלום' },
        { speaker: 'יוסי', text: 'היי' },
      ],
    });
    expect(file.subarray(0, 2).toString()).toBe('PK'); // a .docx is a zip archive
    expect(file.length).toBeGreaterThan(2000);
  });
});

describe('straight-through playback (hands free)', () => {
  const k: Kind[] = ['other', 'mine', 'silent', 'mine'];
  const go = (mode: 'loop_both' | 'loop_other', s: PState, ...evs: PlayerEvent[]) => evs.reduce((st, ev) => reduce(k, st, ev, mode), s);

  it('both speakers: plays every line without a tap and stops at the end', () => {
    let s = start(k, 0, 'loop_both');
    expect(s).toMatchObject({ idx: 0, phase: 'speaking' });
    s = go('loop_both', s, 'ended');
    expect(s).toMatchObject({ idx: 1, phase: 'speaking' }); // my line is played too
    s = go('loop_both', s, 'ended');
    expect(s).toMatchObject({ idx: 2, phase: 'pausing' });
    s = go('loop_both', s, 'ended', 'ended');
    expect(s).toMatchObject({ idx: 4, phase: 'done' });
    expect(go('loop_both', s, 'ended')).toBe(s);
  });

  it('other speaker only: my lines are a silence that ends by itself', () => {
    let s = start(k, 1, 'loop_other');
    expect(s).toMatchObject({ idx: 1, phase: 'pausing' });
    s = go('loop_other', s, 'ended', 'ended');
    expect(s).toMatchObject({ idx: 3, phase: 'pausing' });
    s = go('loop_other', s, 'ended');
    expect(s.phase).toBe('done');
  });

  it('listen mode waits on my lines like tap mode', () => {
    let s = start(k, 0, 'listen');
    expect(s).toMatchObject({ idx: 0, phase: 'speaking' });
    s = reduce(k, s, 'ended', 'listen');
    expect(s).toMatchObject({ idx: 1, phase: 'waiting' });
    expect(reduce(k, s, 'ended', 'listen')).toBe(s);
    expect(reduce(k, s, 'tap', 'listen')).toMatchObject({ idx: 2, phase: 'pausing' });
  });

  it('a recording that cannot play does not stop the scene', () => {
    const s = go('loop_both', start(k, 0, 'loop_both'), 'fail');
    expect(s).toMatchObject({ idx: 0, phase: 'pausing' });
    expect(go('loop_both', s, 'ended')).toMatchObject({ idx: 1, phase: 'speaking' });
  });

  it('the silence for my line is as long as the line', () => {
    expect(spokenSeconds([[0.4, 1], [1, 3.4]])).toBeCloseTo(3);
    expect(spokenSeconds(null)).toBe(0);
    // measured on the scene's recordings: 100 characters in 10 seconds
    const pace = speechPace([{ text: 'x'.repeat(100), timings: [[0, 10]] }]);
    expect(pace).toBeCloseTo(0.1);
    expect(speechPace([])).toBeGreaterThan(0);
    expect(gapSeconds('x'.repeat(50), null, pace)).toBeCloseTo(50 * 0.1 * 1.15 + 0.5);
    expect(gapSeconds('', [[0, 4]], pace)).toBeCloseTo(4 * 1.15 + 0.5); // my own recording, when there is one
    expect(gapSeconds('hi', null, pace)).toBe(1.5);
  });
});
