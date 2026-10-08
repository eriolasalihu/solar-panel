import { useComputedColorScheme } from '@mantine/core';
import darkLogo from '@/assets/brand/acesolar-logo.svg';
import lightLogo from '@/assets/brand/acesolar-logo-light.svg';

type BrandLogoProps = {
  /**
   * "dark" backgrounds (sidebar, login panel) get the white wordmark;
   * "light" ones get it too when the app is in dark mode.
   */
  on?: 'light' | 'dark';
  /** Height in px; the width follows the logo's 166×44 shape. */
  height?: number;
  className?: string;
};

/**
 * The ACE Solar logo. The navy wordmark disappears on dark surfaces, so
 * those get a copy with a white wordmark (same blue mark).
 */
const BrandLogo = ({
  on = 'light',
  height = 32,
  className,
}: BrandLogoProps) => {
  const scheme = useComputedColorScheme('light');
  const onDark = on === 'dark' || scheme === 'dark';
  return (
    <img
      src={onDark ? lightLogo : darkLogo}
      alt='ACE Solar'
      height={height}
      width={Math.round((height * 166) / 44)}
      className={className}
      draggable={false}
    />
  );
};

export default BrandLogo;
