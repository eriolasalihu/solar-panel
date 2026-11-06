import { Box, Text } from '@mantine/core';
import { IconMessage } from '@tabler/icons-react';
import { HistoryTimeline, type HistoryItem } from '@/components/common';
import { ACTIVITY_KIND_LOOKS } from '@/config';
import { ActivityKind, type IStockMovement } from '@/interfaces';
import { formatQuantity } from '@/utils';

type MovementTimelineProps = {
  rows: IStockMovement[];
  /** All products' history: the product's name leads each line. */
  withProduct?: boolean;
};

/**
 * Stock movements on the shared HistoryTimeline: what happened and how
 * much, for which project and who, and what was left in the depot with a
 * small bar against the highest level shown.
 */
const MovementTimeline = ({
  rows,
  withProduct = false,
}: MovementTimelineProps) => {
  const peak = Math.max(1, ...rows.map((r) => r.balanceAfter));
  const items: HistoryItem[] = rows.map((m) => {
    const { label, tone, icon } = ACTIVITY_KIND_LOOKS[ActivityKind[m.type]];
    const where = m.project?.title ?? m.shipment?.name ?? null;
    const note = m.note && m.note !== where ? m.note : null;
    return {
      key: m.id,
      date: m.occurredAt,
      icon,
      tone,
      // Customs stock says so in the title: "Hyri në depo · Doganor".
      title: m.customs ? `${label} · Doganor` : label,
      amount: formatQuantity(m.quantity, m.product.unit, { signed: true }),
      amountTone: m.quantity > 0 ? 'success' : 'default',
      subtitle: [withProduct && m.product.name, where, m.user?.fullName]
        .filter(Boolean)
        .join(' · '),
      extra: (
        <>
          <Box className='flex items-center gap-2'>
            <Box
              aria-hidden
              className='h-1.5 w-20 overflow-hidden rounded-full bg-line'
            >
              <Box
                className='h-full rounded-full bg-primary'
                style={{
                  width: `${Math.round((m.balanceAfter / peak) * 100)}%`,
                }}
              />
            </Box>
            <Text className='text-xs tabular-nums text-secondary'>
              mbetën në depo{' '}
              <span className='font-medium text-default'>
                {formatQuantity(m.balanceAfter, m.product.unit)}
              </span>
            </Text>
          </Box>
          {note && (
            <Text className='mt-1.5 flex items-start gap-1.5 text-xs text-secondary'>
              <IconMessage
                size={13}
                aria-hidden
                className='mt-px shrink-0 text-tertiary'
              />
              {note}
            </Text>
          )}
        </>
      ),
    };
  });
  return <HistoryTimeline items={items} />;
};

export default MovementTimeline;
