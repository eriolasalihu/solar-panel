import { Text } from '@mantine/core';
import { REQUEST_AGE } from '@/config';
import { daysSince } from '@/utils';

/**
 * How long a request has waited, as quiet text in its own column: grey,
 * amber from REQUEST_AGE.warnDays, red (and bold) from lateDays — so red
 * stays rare, and matches what Sot's tile counts as old.
 */
const RequestAge = ({ since }: { since: string }) => {
  const days = daysSince(since);
  const look =
    days >= REQUEST_AGE.lateDays
      ? 'font-semibold text-danger-fg'
      : days >= REQUEST_AGE.warnDays
        ? 'font-medium text-warning-fg'
        : 'text-tertiary';
  return (
    <Text className={`w-14 shrink-0 text-right text-xs tabular-nums ${look}`}>
      {days <= 0 ? 'sot' : days === 1 ? '1 ditë' : `${days} ditë`}
    </Text>
  );
};

export default RequestAge;
