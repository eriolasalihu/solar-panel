import type { ReactNode } from 'react';
import { Card, SectionHeader } from '@/components/common';
import { TONE_DOT_CLASSES, type Tone } from '@/config';

/** A block of the weekly report: a Card titled by a SectionHeader, with an optional tone dot. */
const ReportCard = ({
  title,
  tone,
  children,
}: {
  title: string;
  /** A small dot of the tone before the title (moved = success, stuck = danger). */
  tone?: Tone;
  children: ReactNode;
}) => (
  <Card className='min-w-0'>
    <SectionHeader
      order={3}
      size='sm'
      className='mb-2'
      title={
        <span className='flex items-center gap-2'>
          {tone && (
            <span
              aria-hidden
              className={`h-2 w-2 rounded-full ${TONE_DOT_CLASSES[tone]}`}
            />
          )}
          {title}
        </span>
      }
    />
    {children}
  </Card>
);

export default ReportCard;
