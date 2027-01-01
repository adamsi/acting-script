'use client';
import { classLayout, HEBREW_MONTHS, type Box } from './class-photo-core';

/** Shrinks a photo the participant picked to at most `max` pixels on its long side, as a JPEG data URL. */
export async function shrinkPhoto(file: File, max = 1400, quality = 0.88): Promise<string> {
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
  return c.toDataURL('image/jpeg', quality);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load the image ${src.slice(0, 60)}`));
    img.src = src;
  });
}

/** Chubbuck pink, as in the logo; the logo's own colour is used when it loads. */
const CHUBBUCK_PINK = '#e01655';

/** The photo (in black and white unless asked for colour), filling the box (cropped; faces are usually in the upper part). */
function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, box: Box, color = false) {
  const x = Math.round(box.x), y = Math.round(box.y), w = Math.round(box.w), h = Math.round(box.h);
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const o = off.getContext('2d', { willReadFrequently: true })!;
  if (img) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale, sh = h / scale;
    o.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.3, sw, sh, 0, 0, w, h);
    // black and white by hand (canvas filters are missing in some Safari versions), with a little contrast
    if (color) return off;
    const data = o.getImageData(0, 0, w, h);
    const p = data.data;
    // a soft S curve (deeper blacks, cleaner whites) and a faint warm tone in the mid greys, like a printed portrait
    const tone = new Uint8ClampedArray(256 * 3);
    for (let v = 0; v < 256; v++) {
      const t = v / 255;
      const s = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
      const l = 255 * (0.55 * s + 0.45 * t);
      const warm = 7 * Math.sin(Math.PI * t);
      tone[v * 3] = l + warm;
      tone[v * 3 + 1] = l + warm * 0.3;
      tone[v * 3 + 2] = l - warm * 0.6;
    }
    for (let i = 0; i < p.length; i += 4) {
      const v = Math.round(0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) * 3;
      p[i] = tone[v];
      p[i + 1] = tone[v + 1];
      p[i + 2] = tone[v + 2];
    }
    o.putImageData(data, 0, 0);
  } else {
    o.fillStyle = '#3a3a3f';
    o.fillRect(0, 0, w, h);
  }
  return off;
}

/** The largest size at which every one of the names fits its strip, so all the names in a group look the same. */
function nameSize(ctx: CanvasRenderingContext2D, font: string, names: string[], band: Box) {
  let size = band.h * 0.62;
  const fits = () => names.every((n) => ctx.measureText(n).width <= band.w * 0.9);
  ctx.font = `700 ${size}px ${font}`;
  while (!fits() && size > 8) ctx.font = `700 ${(size -= 1)}px ${font}`;
  return size;
}

/** The white polaroid card, with a soft shadow under it. */
function polaroidFrame(ctx: CanvasRenderingContext2D, frame: Box) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = frame.w * 0.05;
  ctx.shadowOffsetY = frame.w * 0.015;
  ctx.fillStyle = '#f5f3ee';
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
  ctx.restore();
}

/** A polaroid: the photo in its white card, and the name handwritten in dark ink on the strip under it. */
function card(ctx: CanvasRenderingContext2D, font: string, img: HTMLImageElement | null, name: string, c: { frame: Box; photo: Box; label: Box }, size: number, color: boolean) {
  polaroidFrame(ctx, c.frame);
  ctx.drawImage(drawPhoto(ctx, img, c.photo, color), c.photo.x, c.photo.y, c.photo.w, c.photo.h);
  ctx.font = `700 ${size}px ${font}`;
  ctx.fillStyle = '#2a2a2e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(name, c.label.x + c.label.w / 2, c.label.y + c.label.h * 0.52);
}

export interface PhotoPerson {
  name: string;
  /** photo URL, or null for none */
  photo: string | null;
}

/** A one-page A4 PDF holding a JPEG. */
function a4Pdf(jpeg: Uint8Array, px: { width: number; height: number }): Blob {
  const W = 595.28, H = 841.89;
  const enc = new TextEncoder();
  const parts: (Uint8Array | string)[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (p: Uint8Array | string) => {
    parts.push(p);
    length += typeof p === 'string' ? enc.encode(p).length : p.length;
  };
  const obj = (n: number, body: string, stream?: Uint8Array) => {
    offsets[n] = length;
    push(`${n} 0 obj\n${body}\n`);
    if (stream) {
      push('stream\n');
      push(stream);
      push('\nendstream\n');
    }
    push('endobj\n');
  };
  const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${px.width} /Height ${px.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  obj(5, `<< /Length ${draw.length} >>`, draw);
  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

/** The handwriting font of the names on the cards (Amatic SC, Hebrew), loaded once. */
let hand: Promise<boolean> | null = null;
const loadHand = () =>
  (hand ??= new FontFace('ClassPhotoHand', 'url(/class-photo/hand-700.woff2)', { weight: '700' })
    .load()
    .then((f) => (document.fonts.add(f), true))
    .catch(() => false));

/**
 * Draws the class photo on an A4 page, like the studio's framed posters: polaroids on a dark page, the logo, the
 * teacher and the assistant teacher on top, the headline, then the participants.
 */
export async function drawClassPhoto(opts: {
  course: string;
  month: number;
  year: number;
  teacher: PhotoPerson | null;
  assistant: PhotoPerson | null;
  participants: PhotoPerson[];
  /** the photos in colour (black and white by default) */
  color?: boolean;
}): Promise<{ png: Blob; pdf: Blob }> {
  const L = classLayout(opts.participants.length, !!opts.assistant);
  const canvas = document.createElement('canvas');
  canvas.width = L.width;
  canvas.height = L.height;
  const ctx = canvas.getContext('2d')!;
  const k = L.unit;
  const color = !!opts.color;

  // the app's own Arimo (next/font gives it a generated family name) for the headline; handwriting for the names
  const font = getComputedStyle(document.body).fontFamily || 'Arimo, Arial, sans-serif';
  await Promise.all([document.fonts.load(`700 40px ${font}`, 'אבג'), loadHand()]).catch(() => {});
  const handFont = `ClassPhotoHand, ${font}`;
  const load = (src: string | null) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null));
  const [teacherImg, assistantImg, logo, ...people] = await Promise.all([
    load(opts.teacher?.photo ?? null),
    load(opts.assistant?.photo ?? null),
    load('/logo-wide.jpg'),
    ...opts.participants.map((p) => load(p.photo)),
  ]);

  // Chubbuck pink, taken from the logo itself so the two match
  let pink = CHUBBUCK_PINK;
  if (logo) {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    probe.drawImage(logo, 2, 2, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    pink = `rgb(${r},${g},${b})`;
  }

  // background: deep charcoal, a little lighter behind the top
  ctx.fillStyle = '#1b1b1f';
  ctx.fillRect(0, 0, L.width, L.height);
  const glow = ctx.createRadialGradient(L.width / 2, 600 * k, 0, L.width / 2, 600 * k, L.width * 0.9);
  glow.addColorStop(0, 'rgba(255,255,255,0.09)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, L.width, L.height);

  // the logo polaroid: pink all the way inside the white border, the logo in the middle
  const lc = L.logo;
  polaroidFrame(ctx, lc.frame);
  const inner = { x: lc.photo.x, y: lc.photo.y, w: lc.photo.w, h: lc.photo.h + lc.label.h - (lc.photo.x - lc.frame.x) };
  ctx.fillStyle = pink;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  if (logo) {
    const w = inner.w * 0.92;
    const h = (w * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, inner.x + (inner.w - w) / 2, inner.y + (inner.h - h) / 2, w, h);
  }

  const teachers: { img: HTMLImageElement | null; name: string; c: { frame: Box; photo: Box; label: Box } }[] = [];
  if (opts.teacher) teachers.push({ img: teacherImg, name: `מנחה – ${opts.teacher.name}`, c: { frame: L.teacherFrame, photo: L.teacher, label: L.teacherLabel } });
  if (opts.assistant && L.assistant && L.assistantLabel && L.assistantFrame)
    teachers.push({ img: assistantImg, name: `עוזר/ת הוראה – ${opts.assistant.name}`, c: { frame: L.assistantFrame, photo: L.assistant, label: L.assistantLabel } });
  for (const t of teachers) card(ctx, handFont, t.img, t.name, t.c, nameSize(ctx, handFont, [t.name], t.c.label), color);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  const fit = (text: string, weight: number, size: number, max: number) => {
    ctx.font = `${weight} ${size}px ${font}`;
    while (ctx.measureText(text).width > max && size > 10) ctx.font = `${weight} ${(size -= 2)}px ${font}`;
  };
  ctx.fillStyle = '#fff';
  fit(opts.course, 700, L.course.size, L.width * 0.82);
  ctx.fillText(opts.course, L.course.x, L.course.y);
  const date = `${HEBREW_MONTHS[opts.month - 1]} ${opts.year}`;
  ctx.fillStyle = pink;
  fit(date, 700, L.date.size, L.width * 0.82);
  ctx.fillText(date, L.date.x, L.date.y);

  if (L.people.length) {
    const size = nameSize(ctx, handFont, opts.participants.map((p) => p.name), L.people[0].label);
    opts.participants.forEach((p, i) => card(ctx, handFont, people[i], p.name, L.people[i], size, color));
  }

  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/png'));
  const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/jpeg', 0.92));
  return { png, pdf: a4Pdf(new Uint8Array(await jpeg.arrayBuffer()), L) };
}
