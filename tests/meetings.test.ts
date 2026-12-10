import { describe, expect, it } from 'vitest';
import { israelNow, planSlots, planSpan, upcoming } from '../lib/meetings-core';

describe('personal meetings', () => {
  it('plans meetings back to back with a break after every few', () => {
    // 10:00-14:00, 45 minutes, a 15-minute break after every 2
    expect(planSlots({ start: 600, end: 840, minutes: 45, breakEvery: 2, breakMinutes: 15 })).toEqual([600, 645, 705, 750]);
    // no breaks
    expect(planSlots({ start: 600, end: 720, minutes: 30, breakEvery: 0, breakMinutes: 0 })).toEqual([600, 630, 660, 690]);
    // the last meeting must end in time
    expect(planSlots({ start: 600, end: 700, minutes: 45, breakEvery: 0, breakMinutes: 0 })).toEqual([600, 645]);
    // by number of meetings: 5 meetings from 10:00, a break after every 2
    expect(planSlots({ start: 600, end: 0, count: 5, minutes: 45, breakEvery: 2, breakMinutes: 15 })).toEqual([600, 645, 705, 750, 810]);
    // never past midnight
    expect(planSlots({ start: 1320, end: 0, count: 5, minutes: 60, breakEvery: 0, breakMinutes: 0 })).toEqual([1320, 1380]);
    // from an end time: 5 meetings of 45 with a 15-minute break after every 2 end at 14:00 when they start at 10:00
    const span = planSpan({ count: 5, minutes: 45, breakEvery: 2, breakMinutes: 15 });
    expect(span).toBe(255);
    const last = planSlots({ start: 840 - span, end: 0, count: 5, minutes: 45, breakEvery: 2, breakMinutes: 15 }).pop()!;
    expect(last + 45).toBe(840);
    expect(planSpan({ count: 4, minutes: 30, breakEvery: 0, breakMinutes: 10 })).toBe(120);
    expect(planSlots({ start: 700, end: 600, minutes: 45, breakEvery: 0, breakMinutes: 0 })).toEqual([]);
  });

  it('knows the time in Israel', () => {
    expect(israelNow(new Date('2026-12-10T22:30:00Z'))).toEqual({ day: '2026-12-11', minute: 30 });
    expect(israelNow(new Date('2026-07-01T09:00:00Z'))).toEqual({ day: '2026-07-01', minute: 720 });
    const now = { day: '2026-12-10', minute: 600 };
    expect(upcoming({ day: '2026-12-10', start: 601 }, now)).toBe(true);
    expect(upcoming({ day: '2026-12-10', start: 600 }, now)).toBe(false);
    expect(upcoming({ day: '2026-12-09', start: 900 }, now)).toBe(false);
  });
});
