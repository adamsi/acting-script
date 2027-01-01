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

/** The largest bold size at which every one of the names fits its band, so all the names in a group look the same. */
function nameSize(ctx: CanvasRenderingContext2D, font: string, names: string[], band: Box) {
  let size = band.h * 0.5;
  const fits = () => names.every((n) => ctx.measureText(n).width <= band.w * 0.88);
  ctx.font = `700 ${size}px ${font}`;
  while (!fits() && size > 8) ctx.font = `700 ${(size -= 1)}px ${font}`;
  return size;
}

/** A card: the photo with rounded top corners, and the name on a pink band under it, with a soft shadow and a hairline frame. */
function card(ctx: CanvasRenderingContext2D, font: string, pink: string, img: HTMLImageElement | null, name: string, photo: Box, band: Box, size: number) {
  const r = photo.w * 0.045;
  const whole = { x: photo.x, y: photo.y, w: photo.w, h: photo.h + band.h };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = photo.w * 0.07;
  ctx.shadowOffsetY = photo.w * 0.02;
  ctx.fillStyle = pink;
  roundRect(ctx, whole, { tl: r, tr: r, br: r, bl: r });
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, photo, { tl: r, tr: r });
  ctx.clip();
  ctx.drawImage(drawPhoto(ctx, img, photo), photo.x, photo.y, photo.w, photo.h);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1, photo.w * 0.005);
  roundRect(ctx, whole, { tl: r, tr: r, br: r, bl: r });
  ctx.stroke();
  ctx.restore();

  ctx.font = `700 ${size}px ${font}`;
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
  /** extras: a fine grain with darker edges, an inner frame line, the studio's line at the bottom */
  texture?: boolean;
  doubleFrame?: boolean;
  footer?: boolean;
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
  if (opts.texture) {
    const edge = ctx.createRadialGradient(L.width / 2, L.height / 2, L.width * 0.45, L.width / 2, L.height / 2, L.height * 0.75);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, L.width, L.height);
    const grain = ctx.getImageData(0, 0, L.width, L.height);
    const g = grain.data;
    let seed = 7;
    for (let i = 0; i < g.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const n = ((seed >> 16) % 13) - 6;
      g[i] += n;
      g[i + 1] += n;
      g[i + 2] += n;
    }
    ctx.putImageData(grain, 0, 0);
  }
  // a thin pink frame around the page
  ctx.strokeStyle = pink;
  ctx.lineWidth = 6 * k;
  ctx.strokeRect(60 * k, 60 * k, L.width - 120 * k, L.height - 120 * k);
  if (opts.doubleFrame) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2 * k;
    ctx.strokeRect(84 * k, 84 * k, L.width - 168 * k, L.height - 168 * k);
  }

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

  // the teachers, each with a small grey role line under the card
  const role = (text: string, b: Box) => {
    ctx.font = `400 ${L.role.size}px ${font}`;
    ctx.fillStyle = '#a3a3aa';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, b.x + b.w / 2, L.role.y);
  };
  if (opts.teacher) {
    card(ctx, font, pink, teacherImg, opts.teacher.name, L.teacher, L.teacherLabel, nameSize(ctx, font, [opts.teacher.name], L.teacherLabel));
    role('מנחה', L.teacher);
  }
  if (opts.assistant && L.assistant && L.assistantLabel) {
    card(ctx, font, pink, assistantImg, opts.assistant.name, L.assistant, L.assistantLabel, nameSize(ctx, font, [opts.assistant.name], L.assistantLabel));
    role('עוזר/ת הוראה', L.assistant);
  }

  // the participants' heading, with a thin pink line on each side
  const heading = 'משתתפי הסדנה';
  ctx.font = `700 ${L.divider.size}px ${font}`;
  ctx.fillStyle = '#d9d9de';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(heading, L.divider.x, L.divider.y);
  const half = ctx.measureText(heading).width / 2 + 40 * k;
  ctx.fillStyle = pink;
  ctx.fillRect(L.divider.x + half, L.divider.y - 2 * k, L.divider.w * 0.75, 4 * k);
  ctx.fillRect(L.divider.x - half - L.divider.w * 0.75, L.divider.y - 2 * k, L.divider.w * 0.75, 4 * k);

  if (L.people.length) {
    const size = nameSize(ctx, font, opts.participants.map((p) => p.name), L.people[0].label);
    opts.participants.forEach((p, i) => card(ctx, font, pink, people[i], p.name, L.people[i].photo, L.people[i].label, size));
  }

  if (opts.footer) {
    ctx.font = `400 ${30 * k}px ${font}`;
    ctx.fillStyle = '#8c8c93';
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    ctx.fillText('צ׳בק ישראל · www.chubbuckisrael.com', L.width / 2, L.height - 116 * k);
  }

  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/png'));
  const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/jpeg', 0.92));
  return { png, pdf: a4Pdf(new Uint8Array(await jpeg.arrayBuffer()), L) };
}
