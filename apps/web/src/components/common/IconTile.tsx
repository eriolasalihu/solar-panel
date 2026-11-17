import type { Icon } from '@tabler/icons-react';
import { isValidElement, type ReactElement } from 'react';
import { TONE_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common';

type IconTileSize = 'sm' | 'md' | 'lg' | 'xl';

type IconTileProps = {
  /** A Tabler icon component (sized for you), or an already-rendered icon. */
  icon: Icon | ReactElement;
  /** 'primary' by default. */
  tone?: Tone;
  /** sm 32px · md 40px (default) · lg 48px · xl 64px. */
  size?: IconTileSize;
  /** A circle instead of a rounded square. */
  round?: boolean;
  /** Adds the tone's ring. */
  ringed?: boolean;
  /** Names the icon for screen readers (role="img"); without it, it's decorative. */
  label?: string;
  className?: string;
};

const BOX: Record<IconTileSize, string> = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};
const ICON: Record<IconTileSize, number> = { sm: 18, md: 22, lg: 26, xl: 34 };
const RADIUS: Record<IconTileSize, string> = {
  sm: 'rounded-[10px]',
  md: 'rounded-[13px]',
  lg: 'rounded-[14px]',
  xl: 'rounded-[18px]',
};

/**
 * An icon on a tinted square (or circle) of its tone. Use it for category
 * icons, the icon of a StatCard/EmptyState/alert row, coming-soon pages.
 */
const IconTile = ({
  icon: TileIcon,
  tone = 'primary',
  size = 'md',
  round = false,
  ringed = false,
  label,
  className,
}: IconTileProps) => (
  <span
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    className={cx(
      'flex shrink-0 items-center justify-center',
      BOX[size],
      round ? 'rounded-full' : RADIUS[size],
      ringed && 'ring-1',
      TONE_CLASSES[tone],
      className,
    )}
  >
    {isValidElement(TileIcon) ? (
      TileIcon
    ) : (
      <TileIcon size={ICON[size]} stroke={1.8} aria-hidden />
    )}
  </span>
);

export default IconTile;
