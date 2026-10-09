import { useMediaQuery } from '@mantine/hooks';

/**
 * True from Tailwind's `lg` (1024px) up: where a list/detail screen shows
 * a table and a split view instead of phone cards. Read on the first
 * render, so a computer never flashes the phone layout.
 */
const useIsWide = () =>
  useMediaQuery('(min-width: 64em)', undefined, {
    getInitialValueInEffect: false,
  });

export default useIsWide;
