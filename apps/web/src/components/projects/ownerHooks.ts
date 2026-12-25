import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/routes/paths';

// Small hooks of the owner's project page (OwnerProjectCard, the page).

/** "Kthehu": the page before (the list, with its filters), else Projektet. */
export const useBackToList = () => {
  const navigate = useNavigate();
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) void navigate(-1);
    else void navigate(ROUTE_PATHS.PROJECTS);
  };
};

/** Moves focus to a view's heading when the view changes. */
export function useFocusOnMount<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, [key]);
  return ref;
}

/**
 * For a bar pinned to the bottom of the screen: the left edge and width
 * of the place it belongs to (a spacer in the page), and the bar's own
 * height for that spacer, kept in step on resize.
 */
export function usePinnedBar<S extends HTMLElement, B extends HTMLElement>() {
  const spacer = useRef<S>(null);
  const bar = useRef<B>(null);
  const [box, setBox] = useState({ left: 0, width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const s = spacer.current?.getBoundingClientRect();
      const b = bar.current?.getBoundingClientRect();
      if (!s || !b) return;
      setBox((prev) =>
        prev.left === s.left &&
        prev.width === s.width &&
        prev.height === b.height
          ? prev
          : { left: s.left, width: s.width, height: b.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (spacer.current) observer.observe(spacer.current);
    if (bar.current) observer.observe(bar.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return { spacer, bar, box };
}
