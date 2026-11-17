import { Box, Text } from '@mantine/core';
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconBulb,
  IconCircleCheck,
  IconInfoCircle,
  IconSparkles,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { TONE_SURFACE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common';

type CalloutProps = {
  /** 'info' by default. */
  tone?: Tone;
  /** Replaces the tone's default icon; `null` shows none. */
  icon?: Icon | null;
  title?: ReactNode;
  children?: ReactNode;
  /** Buttons or a link under the text. */
  action?: ReactNode;
  /** 'alert' for errors that just appeared, 'status' for live updates. */
  role?: 'alert' | 'status';
  /** Heading level of the title when it labels a section, e.g. 'h3'. */
  titleComponent?: 'p' | 'h2' | 'h3' | 'h4';
  id?: string;
  className?: string;
};

const DEFAULT_ICONS: Record<Tone, Icon> = {
  primary: IconSparkles,
  accent: IconBulb,
  success: IconCircleCheck,
  warning: IconAlertTriangle,
  danger: IconAlertCircle,
  info: IconInfoCircle,
  neutral: IconInfoCircle,
};

/**
 * A tinted message box: warnings ("Kujdes"), errors, tips, the assistant
 * card, "Mungon në stok", missing data. Text stays in the default colour;
 * the tone colours the tint, the ring and the icon.
 */
const Callout = ({
  tone = 'info',
  icon,
  title,
  children,
  action,
  role,
  titleComponent = 'p',
  id,
  className,
}: CalloutProps) => {
  const CalloutIcon = icon === undefined ? DEFAULT_ICONS[tone] : icon;
  return (
    <Box
      role={role}
      className={cx(
        'flex gap-3 rounded-2xl p-4 ring-1',
        TONE_SURFACE_CLASSES[tone],
        className,
      )}
    >
      {CalloutIcon && (
        <CalloutIcon
          size={24}
          aria-hidden
          className={cx('mt-0.5 shrink-0', TONE_TEXT_CLASSES[tone])}
        />
      )}
      <Box className='min-w-0 flex-1'>
        {title && (
          <Text
            component={titleComponent}
            id={id}
            className='text-base font-semibold text-default'
          >
            {title}
          </Text>
        )}
        {children && (
          <Box
            className={cx('text-base text-default', Boolean(title) && 'mt-1')}
          >
            {children}
          </Box>
        )}
        {action && <Box className='mt-3 flex flex-wrap gap-2'>{action}</Box>}
      </Box>
    </Box>
  );
};

export default Callout;
