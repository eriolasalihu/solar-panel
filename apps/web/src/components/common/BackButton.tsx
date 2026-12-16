import { Tooltip, UnstyledButton } from '@mantine/core';
import { IconChevronLeft } from '@tabler/icons-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cx } from './cx';

const LABEL = 'Kthehu';
const HINT = 'Kthehu te faqja e mëparshme';

/**
 * How many pages back this tab can go inside the app. React Router keeps
 * its own count in the history entry (`idx`, 0 for the tab's first page).
 * A redirect with `replace` (the login, "/" → Pasqyra) keeps it at 0, so
 * the first page after login or in a new tab has no "back".
 */
const appDepth = () => {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' ? idx : 0;
};

/**
 * «Kthehu»: one step back to the page before, as the browser's Back does:
 * the same address, so the same tab, filters and selection. It changes
 * nothing, and is not shown when there is no earlier page in the app.
 * A page that warns about unsaved changes (useBlocker) still warns.
 *
 * - `bar`: the top bar, quiet; from a tablet up it says «Kthehu», on a
 *   phone only ‹ (44×44).
 * - `navy`: on the navy band of a page with no top bar (a project, a
 *   Terreni project), from a tablet up only; phones have the top bar.
 */
export const BackButton = ({
  variant = 'bar',
  className,
}: {
  variant?: 'bar' | 'navy';
  className?: string;
}) => {
  // Read on each page change, so the button appears and hides in step.
  useLocation();
  const navigate = useNavigate();
  if (appDepth() < 1) return null;

  return (
    <Tooltip label={HINT} withArrow openDelay={400}>
      <UnstyledButton
        type='button'
        aria-label={LABEL}
        onClick={() => void navigate(-1)}
        className={cx(
          'inline-flex shrink-0 items-center justify-center gap-1 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          variant === 'bar'
            ? 'h-11 min-w-11 rounded-[14px] text-secondary hover:bg-surface hover:text-default md:h-10 md:pl-2 md:pr-3'
            : 'hidden h-9 rounded-xl pl-1.5 pr-3 text-on-navy/80 hover:bg-on-navy/10 hover:text-on-navy md:inline-flex',
          className,
        )}
      >
        <IconChevronLeft size={18} stroke={2} aria-hidden />
        <span className={variant === 'bar' ? 'hidden md:inline' : undefined}>
          {LABEL}
        </span>
      </UnstyledButton>
    </Tooltip>
  );
};
