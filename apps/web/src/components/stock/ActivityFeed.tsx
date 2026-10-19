import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { SectionLabel } from '@/components/common';
import {
  ACTIVITY_KIND_LOOKS,
  DAMAGE_STATUS_LOOKS,
  TONE_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import { ActivityKind, type IActivityItem } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import { formatDate, formatDayLabel, formatQuantity } from '@/utils';
import ProductImage from './ProductImage';

/** A damage decision reads as the decision itself (U riparua…). */
const lookOf = (item: IActivityItem) =>
  item.kind === ActivityKind.DAMAGE_DECIDED && item.damage
    ? DAMAGE_STATUS_LOOKS[item.damage.status]
    : ACTIVITY_KIND_LOOKS[item.kind];

/** Items in order, split by calendar day: [["sot", […]], ["dje", […]]]. */
const byDay = (items: IActivityItem[]) => {
  const groups: { day: string; items: IActivityItem[] }[] = [];
  for (const item of items) {
    const day = formatDayLabel(item.date);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
};

const FeedRow = ({ item }: { item: IActivityItem }) => {
  const { label, tone, icon: KindIcon } = lookOf(item);
  const details = [item.person?.fullName, item.context].filter(Boolean);
  return (
    <Box
      component={Link}
      to={stockProductPath(item.product.id)}
      className='flex min-w-0 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
    >
      {/* The product's photo with the kind of change as a small badge on it. */}
      <Box className='relative shrink-0'>
        <ProductImage
          imageUrl={item.product.imageUrl}
          name={item.product.name}
          size='md'
        />
        <span
          className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-surface ${TONE_CLASSES[tone]}`}
        >
          <KindIcon size={12} stroke={2.2} aria-hidden />
        </span>
      </Box>

      <Box className='min-w-0 flex-1'>
        <Text className='truncate text-sm font-medium text-default'>
          {item.product.name}
        </Text>
        <Text className='truncate text-xs text-secondary'>
          <span className={`font-medium ${TONE_TEXT_CLASSES[tone]}`}>
            {label}
          </span>
          {details.length > 0 && ` · ${details.join(' · ')}`}
        </Text>
      </Box>

      <Box className='shrink-0 text-right'>
        <Text
          className={`text-sm font-semibold tabular-nums ${
            item.quantity > 0 ? TONE_TEXT_CLASSES.success : 'text-default'
          }`}
        >
          {formatQuantity(item.quantity, item.product.unit, { signed: true })}
        </Text>
        <Text className='text-xs tabular-nums text-tertiary'>
          {formatDate(item.date, 'HH:mm')}
        </Text>
      </Box>
    </Box>
  );
};

/**
 * The latest stock activity as a feed: grouped by day, each row the
 * product's photo with a badge for what happened, who and where, and the
 * quantity. A row opens the product.
 */
const ActivityFeed = ({ items }: { items: IActivityItem[] }) => (
  <Box className='flex flex-col gap-4'>
    {byDay(items).map((group) => (
      <Box key={group.day} component='section'>
        <SectionLabel className='mb-1 px-2'>{group.day}</SectionLabel>
        <Box className='grid grid-cols-1 gap-x-6 xl:grid-cols-2'>
          {group.items.map((item) => (
            <FeedRow key={item.key} item={item} />
          ))}
        </Box>
      </Box>
    ))}
  </Box>
);

export default ActivityFeed;
