import { em, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

/** True below Mantine's `sm` breakpoint (768px), where the sidebar becomes a drawer. */
const useIsMobile = () => {
  const theme = useMantineTheme();
  return (
    useMediaQuery(
      `(max-width: ${em(parseFloat(theme.breakpoints.sm) * 16 - 0.02)})`,
    ) ?? false
  );
};

export default useIsMobile;
