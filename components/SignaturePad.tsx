'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface SignaturePadHandle {
  /** the signature as a PNG data URL (dark ink on a transparent background), or null when nothing was drawn */
  toDataURL: () => string | null;
  clear: () => void;
}

/**
 * A box to sign in with a finger, a pen or the mouse. White like paper in both themes, so the signature
 * looks the same when it is shown later.
 */
const SignaturePad = forwardRef<SignaturePadHandle, { onChange?: (signed: boolean) => void; label: string }>(function SignaturePad({ onChange, label }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  // the canvas is drawn at the screen's pixel density, so the line is sharp
  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = c.getBoundingClientRect();
      if (c.width === Math.round(width * ratio)) return;
      c.width = Math.round(width * ratio);
      c.height = Math.round(height * ratio);
      const ctx = c.getContext('2d')!;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#14161b';
      drawn.current = false;
      onChange?.(false);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [onChange]);

  useImperativeHandle(ref, () => ({
    toDataURL: () => (drawn.current ? canvas.current!.toDataURL('image/png') : null),
    clear: () => {
      const c = canvas.current!;
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      drawn.current = false;
      onChange?.(false);
    },
  }));

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <canvas
      ref={canvas}
      aria-label={label}
      role="img"
      className="h-44 w-full touch-none rounded-2xl border-2 border-dashed border-line bg-white"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = point(e);
        const ctx = canvas.current!.getContext('2d')!;
        ctx.beginPath();
        ctx.arc(last.current.x, last.current.y, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = '#14161b';
        ctx.fill();
      }}
      onPointerMove={(e) => {
        if (!last.current) return;
        const p = point(e);
        const ctx = canvas.current!.getContext('2d')!;
        ctx.beginPath();
        ctx.moveTo(last.current.x, last.current.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        last.current = p;
        if (!drawn.current) {
          drawn.current = true;
          onChange?.(true);
        }
      }}
      onPointerUp={() => (last.current = null)}
      onPointerCancel={() => (last.current = null)}
    />
  );
});

export default SignaturePad;
