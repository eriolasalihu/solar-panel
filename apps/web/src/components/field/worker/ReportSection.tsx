import { Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Card } from '@/components/common';

type ReportSectionProps = {
  /** Anchor, so a missing answer can scroll here. */
  id: string;
  title: string;
  /** One short line under the title. */
  hint?: ReactNode;
  /** Shown in red when the section misses something on "Dërgo". */
  error?: string | null;
  children: ReactNode;
};

/** One block of the field report: a big title, an optional hint, the inputs. */
const ReportSection = ({
  id,
  title,
  hint,
  error,
  children,
}: ReportSectionProps) => (
  <Card
    component='section'
    id={id}
    aria-labelledby={`${id}-title`}
    tone={error ? 'danger' : undefined}
    padding='none'
    className='flex scroll-mt-24 flex-col gap-3 p-4'
  >
    <div>
      <Text
        component='h2'
        id={`${id}-title`}
        className='text-xl font-bold text-navy-fg'
      >
        {title}
      </Text>
      {hint && <Text className='mt-0.5 text-base text-secondary'>{hint}</Text>}
    </div>
    {children}
    {error && (
      <Text role='alert' className='text-base font-semibold text-danger-fg'>
        {error}
      </Text>
    )}
  </Card>
);

export default ReportSection;
