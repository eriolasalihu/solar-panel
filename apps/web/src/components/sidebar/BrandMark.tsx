import { IconSolarPanel } from '@tabler/icons-react';
import { cx } from '@/components/common';

type BrandMarkProps = {
  /** 'sidebar': on the navy sidebar. 'canvas': on the page (phone top bar). */
  on: 'sidebar' | 'canvas';
  /** Admins carry the "Admin" tag; everyone else just sees the name. */
  admin?: boolean;
  /** Only the icon tile (the collapsed sidebar). */
  iconOnly?: boolean;
  className?: string;
};

/** The brand in the shell: icon tile, "ACE Solar" on two lines, the tag. */
const BrandMark = ({
  on,
  admin = false,
  iconOnly = false,
  className,
}: BrandMarkProps) => {
  const sidebar = on === 'sidebar';
  return (
    <span className={cx('flex min-w-0 items-center gap-2.5', className)}>
      <span
        aria-hidden
        className={cx(
          'flex shrink-0 items-center justify-center text-on-primary',
          sidebar
            ? 'h-9 w-9 rounded-[11px] bg-sidebar-tile'
            : 'h-11 w-11 rounded-[14px] bg-navy',
        )}
      >
        <IconSolarPanel size={sidebar ? 20 : 22} stroke={1.8} />
      </span>
      {!iconOnly && (
        <span
          className={cx(
            'text-base font-bold leading-[1.1]',
            sidebar ? 'text-on-primary' : 'text-navy-fg',
          )}
        >
          ACE
          <br />
          Solar
        </span>
      )}
      {admin && !iconOnly && (
        <span
          className={cx(
            'rounded-full px-2 py-1 text-[10.5px] font-bold uppercase leading-none tracking-[0.06em]',
            sidebar
              ? 'ml-auto bg-sidebar-active text-on-sidebar'
              : 'ml-1 bg-primary-soft text-primary-fg max-[359px]:hidden',
          )}
        >
          Admin
        </span>
      )}
    </span>
  );
};

export default BrandMark;
