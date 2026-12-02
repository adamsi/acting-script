import { describe, expect, it } from 'vitest';
import { addDays, clash, clock, isDay, minutes, occursOn, slotProblem, weekStart, weekday, type Slot } from '../lib/rehearsal-core';

const slot = (p: Partial<Slot>): Slot => ({ day: '2026-12-02', start: 600, end: 720, weekly: false, until: null, skipped: [], ...p });

describe('rehearsal diary', () => {
  it('does date arithmetic on plain days', () => {
    expect(weekday('2026-12-02')).toBe(3); // Wednesday
    expect(weekStart('2026-12-02')).toBe('2026-11-29');
    expect(addDays('2026-12-30', 7)).toBe('2027-01-06');
    expect(isDay('2026-02-30')).toBe(false);
    expect(clock(1110)).toBe('18:30');
    expect(minutes('18:30')).toBe(1110);
  });

  it('a weekly rehearsal falls on the same weekday until its last day, except skipped days', () => {
    const w = slot({ weekly: true, until: '2026-12-23', skipped: ['2026-12-09'] });
    expect(occursOn(w, '2026-12-02')).toBe(true);
    expect(occursOn(w, '2026-12-03')).toBe(false);
    expect(occursOn(w, '2026-12-09')).toBe(false);
    expect(occursOn(w, '2026-12-16')).toBe(true);
    expect(occursOn(w, '2026-12-30')).toBe(false);
    expect(occursOn(w, '2026-11-25')).toBe(false); // before it started
  });

  it('finds clashes between single and weekly rehearsals', () => {
    const w = slot({ weekly: true });
    expect(clash(slot({ start: 720, end: 780 }), slot({}))).toBeNull(); // back to back is fine
    expect(clash(slot({ start: 700 }), slot({}))).toBe('2026-12-02');
    expect(clash(slot({ day: '2026-12-16', start: 660, end: 700 }), w)).toBe('2026-12-16');
    expect(clash(w, slot({ day: '2026-12-17' }))).toBeNull(); // another weekday
    expect(clash(slot({ day: '2026-11-25' }), w)).toBeNull(); // before the weekly one starts
    expect(clash(slot({ day: '2026-12-09' }), slot({ weekly: true, skipped: ['2026-12-09'] }))).toBeNull();
  });

  it('finds the first week two weekly rehearsals share', () => {
    const a = slot({ weekly: true, skipped: ['2026-12-16'] });
    expect(clash(a, slot({ day: '2026-12-16', weekly: true }))).toBe('2026-12-23');
    expect(clash(slot({ weekly: true, until: '2026-12-09' }), slot({ day: '2026-12-16', weekly: true }))).toBeNull();
    expect(clash(a, slot({ day: '2026-12-03', weekly: true }))).toBeNull();
  });

  it('checks a booking', () => {
    expect(slotProblem(slot({}))).toBe('');
    expect(slotProblem(slot({ end: 600 }))).toBe('bad_order');
    expect(slotProblem(slot({ day: 'x' }))).toBe('bad_date');
    expect(slotProblem(slot({ weekly: true, until: '2026-11-01' }))).toBe('bad_until');
  });
});
