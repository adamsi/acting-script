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

function roundRect(ctx: CanvasRenderingContext2D, b: Box, r: { tl?: number; tr?: number; br?: number; bl?: number }) {
  const { tl = 0, tr = 0, br = 0, bl = 0 } = r;
  ctx.beginPath();
  ctx.moveTo(b.x + tl, b.y);
  ctx.lineTo(b.x + b.w - tr, b.y);
  ctx.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + tr);
  ctx.lineTo(b.x + b.w, b.y + b.h - br);
  ctx.quadraticCurveTo(b.x + b.w, b.y + b.h, b.x + b.w - br, b.y + b.h);
  ctx.lineTo(b.x + bl, b.y + b.h);
  ctx.quadraticCurveTo(b.x, b.y + b.h, b.x, b.y + b.h - bl);
  ctx.lineTo(b.x, b.y + tl);
  ctx.quadraticCurveTo(b.x, b.y, b.x + tl, b.y);
  ctx.closePath();
}

/** The photo in black and white, filling the box (cropped; faces are usually in the upper part). */
function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, box: Box) {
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
    const data = o.getImageData(0, 0, w, h);
    const p = data.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (l - 128) * 1.08 + 128));
    }
    o.putImageData(data, 0, 0);
  } else {
    o.fillStyle = '#3a3a3f';
    o.fillRect(0, 0, w, h);
  }
  return off;
}

/** A card: the photo with rounded top corners, and the name on a pink band under it, with a soft shadow. */
function card(ctx: CanvasRenderingContext2D, font: string, pink: string, img: HTMLImageElement | null, name: string, photo: Box, band: Box) {
  const r = photo.w * 0.045;
  const whole = { x: photo.x, y: photo.y, w: photo.w, h: photo.h + band.h };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = photo.w * 0.09;
  ctx.shadowOffsetY = photo.w * 0.03;
  ctx.fillStyle = pink;
  roundRect(ctx, whole, { tl: r, tr: r, br: r, bl: r });
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, photo, { tl: r, tr: r });
  ctx.clip();
  ctx.drawImage(drawPhoto(ctx, img, photo), photo.x, photo.y, photo.w, photo.h);
  ctx.restore();

  let size = band.h * 0.5;
  ctx.font = `700 ${size}px ${font}`;
  while (ctx.measureText(name).width > band.w * 0.88 && size > 8) ctx.font = `700 ${(size -= 1)}px ${font}`;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(name, band.x + band.w / 2, band.y + band.h / 2 + size * 0.05);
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

/** Draws the class photo on an A4 page: the studio logo and headline, the teachers, then the participants. */
export async function drawClassPhoto(opts: {
  course: string;
  month: number;
  year: number;
  teacher: PhotoPerson | null;
  assistant: PhotoPerson | null;
  participants: PhotoPerson[];
}): Promise<{ png: Blob; pdf: Blob }> {
  const L = classLayout(opts.participants.length, !!opts.assistant);
  const canvas = document.createElement('canvas');
  canvas.width = L.width;
  canvas.height = L.height;
  const ctx = canvas.getContext('2d')!;
  const k = L.unit;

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

  // Chubbuck pink, taken from the logo itself so the two match
  let pink = CHUBBUCK_PINK;
  if (logo) {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    probe.drawImage(logo, 2, 2, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    pink = `rgb(${r},${g},${b})`;
  }

  // background: deep charcoal, a little lighter behind the headline
  ctx.fillStyle = '#1b1b1f';
  ctx.fillRect(0, 0, L.width, L.height);
  const glow = ctx.createRadialGradient(L.width / 2, 520 * k, 0, L.width / 2, 520 * k, L.width * 0.85);
  glow.addColorStop(0, 'rgba(255,255,255,0.10)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, L.width, L.height);
  // a thin pink frame around the page
  ctx.strokeStyle = pink;
  ctx.lineWidth = 6 * k;
  ctx.strokeRect(60 * k, 60 * k, L.width - 120 * k, L.height - 120 * k);

  if (logo) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 40 * k;
    ctx.shadowOffsetY = 10 * k;
    roundRect(ctx, L.logo, { tl: 22 * k, tr: 22 * k, br: 22 * k, bl: 22 * k });
    ctx.fillStyle = pink;
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, L.logo, { tl: 22 * k, tr: 22 * k, br: 22 * k, bl: 22 * k });
    ctx.clip();
    ctx.drawImage(logo, L.logo.x, L.logo.y, L.logo.w, L.logo.h);
    ctx.restore();
  }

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

  if (opts.teacher) card(ctx, font, pink, teacherImg, opts.teacher.name, L.teacher, L.teacherLabel);
  if (opts.assistant && L.assistant && L.assistantLabel) card(ctx, font, pink, assistantImg, opts.assistant.name, L.assistant, L.assistantLabel);

  // a short pink line with a dot between the teachers and the class
  ctx.fillStyle = pink;
  ctx.fillRect(L.divider.x - L.divider.w / 2, L.divider.y - 3 * k, L.divider.w, 6 * k);
  ctx.beginPath();
  ctx.arc(L.divider.x, L.divider.y, 14 * k, 0, Math.PI * 2);
  ctx.fill();

  opts.participants.forEach((p, i) => card(ctx, font, pink, people[i], p.name, L.people[i].photo, L.people[i].label));

  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/png'));
  const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/jpeg', 0.92));
  return { png, pdf: a4Pdf(new Uint8Array(await jpeg.arrayBuffer()), L) };
}
