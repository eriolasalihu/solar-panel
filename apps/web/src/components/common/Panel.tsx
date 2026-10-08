import { Text } from '@mantine/core';
import { useId, type ReactNode } from 'react';
import Card from './Card';
import SectionHeader from './SectionHeader';

type PanelProps = {
  title: string;
  /** One plain sentence under the title. */
  description?: string;
  /** Right of the title, e.g. a button. */
  action?: ReactNode;
  /** A note under the content. */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * A titled Card: the block every workspace page (stock, projects…) is built
 * from. Card + SectionHeader (size lg, h3) + optional footer note.
 */
const Panel = ({
  title,
  description,
  action,
  footer,
  children,
  className,
}: PanelProps) => {
  const headingId = useId();
  return (
    <Card component='section' aria-labelledby={headingId} className={className}>
      <SectionHeader
        id={headingId}
        title={title}
        description={description}
        action={action}
        order={3}
        size='lg'
        className='mb-4'
      />
      {children}
      {footer && (
        <Text
          component='div'
          className='mt-4 border-t border-line pt-3 text-sm text-secondary'
        >
          {footer}
        </Text>
      )}
    </Card>
  );
};

export default Panel;
