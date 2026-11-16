import { useCallback, useState } from 'react';

/** The events that open a phase's hover box and close it again. */
export interface HoverTriggerProps {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
}

export interface PhaseHover {
  /** The phase whose hover box is open, by code; null when none is. */
  openCode: string | null;
  /** The props a phase's bar spreads to open its box on hover or focus. */
  triggerProps: (code: string) => HoverTriggerProps;
}

/** Which phase's hover box is open: one at a time, by mouse or keyboard. */
export function usePhaseHover(): PhaseHover {
  const [openCode, setOpenCode] = useState<string | null>(null);
  const triggerProps = useCallback((code: string): HoverTriggerProps => {
    const open = () => setOpenCode(code);
    const close = () => setOpenCode(null);
    return {
      onMouseEnter: open,
      onMouseLeave: close,
      onFocus: open,
      onBlur: close,
    };
  }, []);
  return { openCode, triggerProps };
}
