import { useReducedMotion } from '@mantine/hooks';
import { useEffect, useRef, useState } from 'react';

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * A number that runs up to `target` instead of appearing at once: from 0
 * on the first render, then from wherever it stands when the target
 * changes (e.g. the period switch). Returns the in-between value, not
 * rounded; the caller formats it. With reduced motion it is the target.
 */
const useCountUp = (target: number, duration = 900) => {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);
  const shown = useRef(value);

  useEffect(() => {
    if (reduceMotion) {
      shown.current = target;
      setValue(target);
      return undefined;
    }
    const from = shown.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min((now - start) / duration, 1);
      shown.current = from + (target - from) * easeOutCubic(t);
      setValue(shown.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduceMotion]);

  return value;
};

export default useCountUp;
