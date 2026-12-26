import { describe, expect, it } from 'vitest';
import { agreementStatus, agreementText, agreementYear, israelYear } from '../lib/agreement-text';

const day = 86_400_000;

describe('participation agreement', () => {
  it('keeps the whole text', () => {
    const text = agreementText();
    expect(text).toContain('הסכם השתתפות בסדנת צ׳בק');
    expect(text).toContain('1.1 מספר המקומות בקורסים מוגבל');
    expect(text).toContain('14. השימוש בסטודיו לחזרות');
  });

  it('gives a new account a week, then blocks it', () => {
    const joinedAt = new Date('2027-03-01T10:00:00Z');
    expect(agreementStatus({ signedThisYear: false, joinedAt, now: new Date(joinedAt.getTime() + 6 * day), admin: false }).blocked).toBe(false);
    const late = agreementStatus({ signedThisYear: false, joinedAt, now: new Date(joinedAt.getTime() + 8 * day), admin: false });
    expect(late.blocked).toBe(true);
    expect(late.deadline).toBe('2027-03-08T10:00:00.000Z');
    expect(agreementStatus({ signedThisYear: true, joinedAt, now: new Date(joinedAt.getTime() + 30 * day), admin: false }).blocked).toBe(false);
    expect(agreementStatus({ signedThisYear: false, joinedAt, now: new Date(joinedAt.getTime() + 30 * day), admin: true }).blocked).toBe(false);
  });

  it('gives accounts that joined before signing began a week from then', () => {
    const st = agreementStatus({ signedThisYear: false, joinedAt: new Date('2024-01-01T10:00:00Z'), now: new Date('2026-12-12T10:00:00Z'), admin: false });
    expect(st.blocked).toBe(false);
    expect(st.deadline).toBe('2026-12-16T22:00:00.000Z');
  });

  it('asks everyone again each January, with a week to sign', () => {
    const joinedAt = new Date('2025-05-01T10:00:00Z');
    const jan3 = agreementStatus({ signedThisYear: false, joinedAt, now: new Date('2027-01-03T10:00:00Z'), admin: false });
    expect(jan3.blocked).toBe(false);
    expect(jan3.deadline).toBe('2027-01-07T22:00:00.000Z');
    expect(agreementStatus({ signedThisYear: false, joinedAt, now: new Date('2027-01-09T10:00:00Z'), admin: false }).blocked).toBe(true);
    // New Year's Eve at 23:30 in Israel is already the new year there
    expect(israelYear(new Date('2026-12-31T22:30:00Z'))).toBe(2027);
  });

  it('signs next year\'s agreement from the 20th of December, without locking anyone before January', () => {
    expect(agreementYear(new Date('2026-12-19T10:00:00Z'))).toBe(2026);
    expect(agreementYear(new Date('2026-12-26T10:00:00Z'))).toBe(2027);
    expect(agreementYear(new Date('2027-01-05T10:00:00Z'))).toBe(2027);
    const dec26 = agreementStatus({ signedThisYear: false, joinedAt: new Date('2025-05-01T10:00:00Z'), now: new Date('2026-12-26T10:00:00Z'), admin: false });
    expect(dec26.blocked).toBe(false);
    expect(dec26.deadline).toBe('2027-01-07T22:00:00.000Z');
  });
});
