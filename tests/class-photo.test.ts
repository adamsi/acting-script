import { describe, expect, it } from 'vitest';
import { classLayout, classTitle, DEFAULT_COURSE } from '../lib/class-photo-core';
import { join, readPhoto } from '../lib/class-photo';

const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

describe('class photo', () => {
  it('titles the photo like the original poster', () => {
    expect(classTitle({ course: DEFAULT_COURSE, month: 3, year: 2026 })).toBe('סדנת מבוא לשיטת צ׳בק - מרץ 2026');
  });

  it('fits any class on an A4 page, rows from the right, a short last row centred', () => {
    const L = classLayout(13, true);
    expect(L.height / L.width).toBeCloseTo(297 / 210, 2);
    expect(L.people).toHaveLength(13);
    const cols = L.people.filter((p) => p.photo.y === L.people[0].photo.y).length;
    const row1 = L.people.slice(0, cols).map((p) => p.photo.x);
    expect([...row1].sort((a, b) => b - a)).toEqual(row1);
    const lastRow = L.people.filter((p) => p.photo.y === L.people[12].photo.y);
    const left = Math.min(...lastRow.map((p) => p.photo.x));
    const right = Math.max(...lastRow.map((p) => p.photo.x + p.photo.w));
    expect(Math.abs(left - (L.width - right))).toBeLessThan(1);
    for (const n of [1, 5, 12, 20, 30, 45, 60]) {
      const l = classLayout(n, n % 2 === 0);
      const below = l.teacherLabel.y + l.teacherLabel.h;
      for (const p of l.people) {
        expect(p.photo.y).toBeGreaterThan(below);
        expect(p.label.y + p.label.h).toBeLessThan(l.height - 100);
        expect(p.photo.x).toBeGreaterThan(100);
        expect(p.photo.x + p.photo.w).toBeLessThan(l.width - 100);
      }
    }
  });

  it('reads only photos', () => {
    expect(readPhoto(jpeg)?.mime).toBe('image/jpeg');
    expect(readPhoto('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(readPhoto('')).toBeNull();
  });

  it('refuses incomplete details before touching the database', async () => {
    const ok = { name: 'דנה לוי', idNumber: '000000018', email: 'dana@example.com', photo: jpeg, accepted: true };
    await expect(join('tok123', { ...ok, name: '' })).rejects.toMatchObject({ code: 'no_name' });
    await expect(join('tok123', { ...ok, idNumber: '123456789' })).rejects.toMatchObject({ code: 'bad_id' });
    await expect(join('tok123', { ...ok, email: 'dana@' })).rejects.toMatchObject({ code: 'bad_email' });
    await expect(join('tok123', { ...ok, photo: undefined })).rejects.toMatchObject({ code: 'bad_photo' });
    await expect(join('tok123', { ...ok, accepted: false })).rejects.toMatchObject({ code: 'not_accepted' });
  });
});
