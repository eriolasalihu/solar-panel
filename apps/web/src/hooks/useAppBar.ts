import { useCallback, useRef } from 'react';

/**
 * Marks the app's top or bottom bar: its height, kept up to date, goes to
 * `--app-bar-top` / `--app-bar-bottom` on <html>. Full-screen modals on
 * phones start and end there, so the header and the bottom buttons stay
 * in sight around them (see globals.css). Returns the bar's ref.
 */
const useAppBar = <T extends HTMLElement>(side: 'top' | 'bottom') => {
  const observer = useRef<ResizeObserver | null>(null);
  return useCallback(
    (node: T | null) => {
      const name = `--app-bar-${side}`;
      const root = document.documentElement;
      observer.current?.disconnect();
      if (!node) {
        root.style.removeProperty(name);
        return;
      }
      const measure = () => {
        // A bar hidden at this width (display: none) measures 0.
        root.style.setProperty(
          name,
          `${node.getBoundingClientRect().height}px`,
        );
      };
      observer.current = new ResizeObserver(measure);
      observer.current.observe(node);
      measure();
    },
    [side],
  );
};

export default useAppBar;
