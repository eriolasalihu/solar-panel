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
  /** A big number under the title, with its small note: "27 · në 12 muaj". */
  headline?: { value: ReactNode; note?: ReactNode };
  /** A note under the content. */
  footer?: ReactNode;
  children: ReactNode;
  /** The admin's denser size: a 16px title, 14px sentence, less padding. */
  compact?: boolean;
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
  headline,
  children,
  compact = false,
  className,
}: PanelProps) => {
  const headingId = useId();
  return (
    <Card
      component='section'
      aria-labelledby={headingId}
      padding={compact ? 'sm' : 'md'}
      className={`flex flex-col${className ? ` ${className}` : ''}`}
    >
      <SectionHeader
        id={headingId}
        title={title}
        description={description}
        action={action}
        order={3}
        size={compact ? 'sm' : 'lg'}
        className={compact ? 'mb-2' : 'mb-4'}
      />
      {headline && (
        <Text
          component='div'
          className='mb-4 flex flex-wrap items-baseline gap-x-2'
        >
          <span className='text-[28px] font-semibold leading-tight tracking-tightest tabular-nums text-default'>
            {headline.value}
          </span>
          {headline.note && (
            <span className='text-sm text-secondary'>{headline.note}</span>
          )}
        </Text>
      )}
      {children}
      {footer && (
        <>
          {/* Grows when the Panel is stretched, so the note stays at the bottom. */}
          <div className='min-h-4 flex-1' aria-hidden />
          <Text
            component='div'
            className='border-t border-line pt-3 text-sm text-secondary'
          >
            {footer}
          </Text>
        </>
      )}
    </Card>
  );
};

export default Panel;
