import { memo, useMemo } from 'react';
import { sketch } from '@/features/terreni/sketches';

interface SketchProps {
  /** A phase or sub-step code: "F3", "F3.1", "P6.4". */
  id: string;
  className?: string;
  /** Spoken name for screen readers; the drawing itself is decorative. */
  title?: string;
}

/**
 * One sketch, inlined. The SVG string is static application code
 * (sketches.ts), never user content, so injecting it is safe; the result
 * is memoised by id.
 */
export const Sketch = memo(({ id, className, title }: SketchProps) => {
  const html = useMemo(() => sketch(id), [id]);
  return (
    <span
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
Sketch.displayName = 'Sketch';
