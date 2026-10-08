import { IconBulb } from '@tabler/icons-react';
import { Callout } from '@/components/common';

// The two-sentence summary and the one action, above the report cards.
const ReportSummary = ({
  summary,
  action,
}: {
  summary: string;
  action: string;
}) => (
  <Callout tone='primary' icon={IconBulb} className='mt-5'>
    <p className='text-sm leading-relaxed'>
      <span className='mr-1 text-xs font-semibold uppercase tracking-wider text-secondary'>
        Me dy fjali:
      </span>
      {summary}{' '}
      <span className='font-medium text-primary-fg'>
        Veprimi më i vlefshëm i javës: {action}
      </span>
    </p>
  </Callout>
);

export default ReportSummary;
