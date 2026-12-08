import { describe, expect, it } from 'vitest';
import { israeliId, LOCK_CHECKLIST, studioRulesText } from '../lib/studio-rules';
import { lockUp, signIn } from '../lib/studio-visits';

const png = 'data:image/png;base64,iVBORw0KGgo=';

describe('studio visits', () => {
  it('keeps the whole rules text, numbered lists included, with each signature', () => {
    const text = studioRulesText();
    expect(text).toContain('אני מצהיר שעצם שליחת ההודעה לשחר רוזן');
    expect(text).toContain('1. סטודיו מסודר.');
    expect(text).toContain('100 ש"ח לשעה');
  });

  it('refuses a signature without accepting, a name or a drawn signature (before touching the database)', async () => {
    await expect(signIn('u', { name: 'דנה לוי', signature: png })).rejects.toMatchObject({ code: 'not_accepted' });
    await expect(signIn('u', { name: ' ', signature: png, accepted: true })).rejects.toMatchObject({ code: 'no_name' });
    await expect(signIn('u', { name: 'דנה לוי', idNumber: '123456789', signature: png, accepted: true })).rejects.toMatchObject({ code: 'bad_id' });
    await expect(signIn('u', { name: 'דנה לוי', signature: png, accepted: true })).rejects.toMatchObject({ code: 'bad_id' });
    await expect(signIn('u', { name: 'דנה לוי', idNumber: '000000018', signature: '', accepted: true })).rejects.toMatchObject({ code: 'no_signature' });
    await expect(signIn('u', { name: 'דנה לוי', idNumber: '000000018', signature: 'data:image/svg+xml;base64,AAAA', accepted: true })).rejects.toMatchObject({ code: 'no_signature' });
  });

  it('refuses to lock up until every item is ticked', async () => {
    await expect(lockUp('u', 'id', { checklist: LOCK_CHECKLIST.slice(1).map((i) => i.id) })).rejects.toMatchObject({ code: 'checklist' });
  });

  it('checks Israeli ID numbers by their check digit', () => {
    expect(israeliId('000000018')).toBe('000000018');
    expect(israeliId('18')).toBeNull();
    expect(israeliId('12345')).toBeNull();
    expect(israeliId('123456782')).toBe('123456782');
    expect(israeliId('123-456-782')).toBe('123456782');
    expect(israeliId('123456789')).toBeNull();
    expect(israeliId('000000000')).toBeNull();
  });
});
