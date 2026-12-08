'use client';
import { classLayout, classTitle, type Box } from './class-photo-core';

/** Shrinks a photo the participant picked to at most `max` pixels on its long side, as a JPEG data URL. */
export async function shrinkPhoto(file: File, max = 1400): Promise<string> {
  const img = await loadImage(URL.createObjectURL(file));
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return c.toDataURL('image/jpeg', 0.88);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load the image ${src.slice(0, 60)}`));
    img.src = src;
  });
}

const BG = '#6b6b6b';
const DARK = '#3d3d3d';
const PINK = '#d98bbb';

/** The photo in black and white, filling the box (cropped; faces are usually in the upper part). */
function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, b: Box) {
  const x = Math.round(b.x), y = Math.round(b.y), w = Math.round(b.w), h = Math.round(b.h);
  if (img) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale, sh = h / scale;
    const sx = (img.naturalWidth - sw) / 2;
    const sy = (img.naturalHeight - sh) * 0.3;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    // black and white by hand: canvas filters are missing in some Safari versions
    const data = ctx.getImageData(x, y, w, h);
    const p = data.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      p[i] = p[i + 1] = p[i + 2] = l;
    }
    ctx.putImageData(data, x, y);
  } else {
    ctx.fillStyle = DARK;
    ctx.fillRect(x, y, w, h);
  }
  frame(ctx, b);
}

function frame(ctx: CanvasRenderingContext2D, b: Box) {
  ctx.strokeStyle = '#000';
  ctx.lineWidth = Math.max(2, b.w / 110);
  ctx.strokeRect(b.x, b.y, b.w, b.h);
}

/** A pink name label; long names get a smaller font so they fit. */
function label(ctx: CanvasRenderingContext2D, font: string, text: string, b: Box) {
  ctx.fillStyle = PINK;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  frame(ctx, b);
  let size = b.h * 0.62;
  ctx.font = `400 ${size}px ${font}`;
  while (ctx.measureText(text).width > b.w * 0.92 && size > 8) ctx.font = `400 ${(size -= 1)}px ${font}`;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + size * 0.04);
}

export interface PhotoPerson {
  name: string;
  /** photo URL, or null for none */
  photo: string | null;
}

/** Draws the class photo: the teachers and the studio logo on top, the headline, then the participants. Returns a PNG. */
export async function drawClassPhoto(opts: {
  course: string;
  month: number;
  year: number;
  teacher: PhotoPerson | null;
  assistant: PhotoPerson | null;
  participants: PhotoPerson[];
  width?: number;
}): Promise<Blob> {
  const L = classLayout(opts.participants.length, opts.width ?? 2000);
  const canvas = document.createElement('canvas');
  canvas.width = L.width;
  canvas.height = L.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  // the app's own Arimo (next/font gives it a generated family name)
  const font = getComputedStyle(document.body).fontFamily || 'Arimo, Arial, sans-serif';
  await Promise.all([document.fonts.load(`400 40px ${font}`, 'אבג'), document.fonts.load(`700 40px ${font}`, 'אבג')]).catch(() => {});
  const load = (src: string | null) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null));
  const [teacherImg, assistantImg, logo, ...people] = await Promise.all([
    load(opts.teacher?.photo ?? null),
    load(opts.assistant?.photo ?? null),
    load('/logo-wide.jpg'),
    ...opts.participants.map((p) => load(p.photo)),
  ]);

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, L.width, L.height);

  for (const b of L.bars) {
    ctx.fillStyle = DARK;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  // the logo on its own pink, sampled from the logo's corner
  if (logo) {
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.drawImage(logo, 0, 0, 1, 1, 0, 0, 1, 1);
    const [r, g, bl] = probe.getImageData(0, 0, 1, 1).data;
    ctx.fillStyle = `rgb(${r},${g},${bl})`;
    ctx.fillRect(L.logo.x, L.logo.y, L.logo.w, L.logo.h);
    const w = L.logo.w * 0.62;
    const h = (w * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, L.logo.x + (L.logo.w - w) / 2, L.logo.y + (L.logo.h - h) / 2, w, h);
  }

  if (opts.assistant) {
    drawPhoto(ctx, assistantImg, L.assistant);
    label(ctx, font, opts.assistant.name, L.assistantLabel);
  } else {
    ctx.fillStyle = DARK;
    ctx.fillRect(L.assistant.x, L.assistant.y, L.assistant.w, L.assistant.h);
    ctx.fillRect(L.assistantLabel.x, L.assistantLabel.y, L.assistantLabel.w, L.assistantLabel.h);
  }
  if (opts.teacher) {
    drawPhoto(ctx, teacherImg, L.teacher);
    label(ctx, font, opts.teacher.name, L.teacherLabel);
  }

  ctx.fillStyle = '#f2f2f2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  let size = L.title.size;
  const title = classTitle(opts);
  ctx.font = `700 ${size}px ${font}`;
  while (ctx.measureText(title).width > L.width * 0.9 && size > 10) ctx.font = `700 ${(size -= 1)}px ${font}`;
  ctx.fillText(title, L.title.x, L.title.y);

  opts.participants.forEach((p, i) => {
    drawPhoto(ctx, people[i], L.people[i].photo);
    label(ctx, font, p.name, L.people[i].label);
  });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/png'));
}
