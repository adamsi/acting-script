import { describe, expect, it } from 'vitest';
import { classLayout, classTitle } from '../lib/class-photo-core';
import { join, readPhoto } from '../lib/class-photo';

const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

describe('class photo', () => {
  it('titles the photo like the original poster', () => {
    expect(classTitle({ course: 'קורס צ׳בק מתחילים', month: 3, year: 2020 })).toBe('קורס צ׳בק מתחילים - מרץ 2020');
  });

  it('fills rows of five from the right and centres a short last row', () => {
    const L = classLayout(13, 2000);
    expect(L.people).toHaveLength(13);
    // first participant on the right of the first row
    const row1 = L.people.slice(0, 5).map((p) => p.photo.x);
    expect([...row1].sort((a, b) => b - a)).toEqual(row1);
    // the last row of three is centred
    const last = L.people.slice(10);
    const left = last[2].photo.x;
    const right = last[0].photo.x + last[0].photo.w;
    expect(Math.abs(left - (2000 - right))).toBeLessThan(1);
    // everything is inside the canvas
    for (const p of L.people) expect(p.label.y + p.label.h).toBeLessThan(L.height);
    expect(classLayout(16).height).toBeGreaterThan(classLayout(15).height);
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
