import { createContext, memo, useContext, useMemo } from 'react';
import { isRoofTemplate } from '@/features/terreni/shared/terreni-kulm';
import { sketch } from './sketches';
import { sketchKulm } from './sketches-kulm';

/**
 * The template of the project on screen ("kulm-v1"), set once by the
 * project page so every sketch below it resolves in the right registry.
 * Missing: the ground registry.
 */
export const SketchTemplateContext = createContext<string | undefined>(
  undefined,
);

interface SketchProps {
  /** A phase or sub-step code: "F3", "F3.1", "P6.4". */
  id: string;
  /**
   * The template the code belongs to. Phase and step codes repeat across
   * templates (P1, F3.1 exist in both), so a roof sketch is looked up by
   * template + id: <Sketch template="kulm-v1" id="F2.1" />. Default: the
   * project on screen (SketchTemplateContext), else the ground registry.
   */
  template?: string;
  className?: string;
  /** Spoken name for screen readers; the drawing itself is decorative. */
  title?: string;
}

/** The SVG of a code in a template's registry (ground when none is given). */
export function sketchFor(id: string, template?: string): string {
  if (isRoofTemplate(template)) {
    // A proposed guide step ("F1.H3") has no drawing: its phase's is shown.
    return sketchKulm(id) ?? sketchKulm(id.split('.')[0] ?? id) ?? sketch('—');
  }
  return sketch(id);
}

/**
 * One sketch, inlined. The SVG string is static application code
 * (sketches.ts, sketches-kulm.ts), never user content, so injecting it is
 * safe; the result is memoised by template and id.
 */
export const Sketch = memo(
  ({ id, template, className, title }: SketchProps) => {
    const fromPage = useContext(SketchTemplateContext);
    const code = template ?? fromPage;
    const html = useMemo(() => sketchFor(id, code), [id, code]);
    return (
      <span
        className={className}
        role={title ? 'img' : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  },
);
Sketch.displayName = 'Sketch';
