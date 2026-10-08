import { Box, Text } from '@mantine/core';
import type { IActivityItem } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';
import { ActivityKindBadge } from './StockBadges';

type ActivityListProps = {
  items: IActivityItem[];
  /** Hide the product name when the list is already about one product. */
  showProduct?: boolean;
};

/** "dje · U mor nga depoja · −24 copë · Panel 550 W · Edoni · Projekti X". */
const ActivityList = ({ items, showProduct = true }: ActivityListProps) => (
  <Box component='ul' className='flex flex-col divide-y divide-line'>
    {items.map((item) => {
      const details = [
        showProduct ? item.product.name : null,
        item.person?.fullName,
        item.context,
      ].filter(Boolean);
      return (
        <Box
          component='li'
          key={item.key}
          className='flex flex-col gap-1 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4'
        >
          <Text className='text-base text-secondary sm:w-44 sm:shrink-0'>
            {formatDayLabel(item.date)}
          </Text>
          <Box className='flex flex-wrap items-center gap-3'>
            <ActivityKindBadge
              kind={item.kind}
              damageStatus={item.damage?.status}
            />
            <Text className='text-lg font-bold tabular-nums text-default'>
              {formatQuantity(item.quantity, item.product.unit, {
                signed: true,
              })}
            </Text>
          </Box>
          <Text className='min-w-0 text-base text-secondary sm:flex-1 sm:basis-48'>
            {details.join(' · ')}
          </Text>
        </Box>
      );
    })}
  </Box>
);

export default ActivityList;
