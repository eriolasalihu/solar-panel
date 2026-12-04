import { Box, Text, UnstyledButton } from '@mantine/core';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** The size the signature is sent at: small, whatever the screen. */
const OUT_WIDTH = 600;
const OUT_HEIGHT = 200;

/**
 * "Nënshkruaj këtu" (Ngarkimi, Pranimi): a finger or a mouse draws on the
 * dashed box; the drawing goes up as a small PNG (the fletëdërgesa keeps
 * it). `onChange(null)` while empty or after «Fshij».
 */
const SignaturePad = ({
  label,
  onChange,
  disabled = false,
}: {
  /** Under the box when it is empty: "Nënshkrimi i shoferit". */
  label: string;
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  // The canvas draws at the screen's pixel density, so the line is sharp.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    c.width = Math.round(width * ratio);
    c.height = Math.round(height * ratio);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // The brand navy (the ink of a signature on paper, in both themes).
    const navy = getComputedStyle(document.documentElement)
      .getPropertyValue('--c-navy')
      .trim();
    ctx.strokeStyle = navy ? `rgb(${navy})` : 'black';
  }, []);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    if (empty) setEmpty(false);
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    last.current = null;
    const c = canvas.current;
    if (!c || empty) return;
    // Scaled down to a small, fixed size before it is sent.
    const out = document.createElement('canvas');
    out.width = OUT_WIDTH;
    out.height = OUT_HEIGHT;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(c, 0, 0, OUT_WIDTH, OUT_HEIGHT);
    onChange(out.toDataURL('image/png'));
  };

  const clear = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.restore();
    }
    setEmpty(true);
    onChange(null);
  };

  return (
    <Box>
      <Box className='relative h-36 rounded-xl border border-dashed border-line-strong bg-surface'>
        <canvas
          ref={canvas}
          aria-label={label}
          role='img'
          className='absolute inset-0 h-full w-full touch-none'
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
        />
        {empty && (
          <Text className='pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-secondary'>
            {label}
          </Text>
        )}
      </Box>
      {!empty && !disabled && (
        <UnstyledButton
          onClick={clear}
          className='mt-1 text-xs font-medium text-primary hover:underline'
        >
          Fshij dhe nënshkruaj sërish
        </UnstyledButton>
      )}
    </Box>
  );
};

export default SignaturePad;
