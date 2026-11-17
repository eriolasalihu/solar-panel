import { Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';

/**
 * A small uppercase overline above a group of content ("CHECKLIST"). Only
 * for overlines: a real heading of a block is a SectionHeader.
 */
const SectionLabel = ({
  children,
  className = 'mb-2',
}: {
  children: ReactNode;
  /** Spacing/extra classes; defaults to a small bottom margin. */
  className?: string;
}) => (
  <Text
    className={cx(
      'text-label uppercase tracking-label text-secondary',
      className,
    )}
  >
    {children}
  </Text>
);

export default SectionLabel;
