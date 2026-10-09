import { Box, Text } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import Card from './Card';
import IconTile from './IconTile';

export type InfoRow = {
  label: string;
  value: ReactNode;
  /** A small icon before the label. */
  icon?: Icon;
};

type InfoCardProps = {
  icon: Icon;
  title: string;
  /** Right of the title, e.g. an edit button. */
  action?: ReactNode;
  /** InfoSections, usually inside an InfoGrid. */
  children: ReactNode;
};

/**
 * "Detajet": a card of facts about one item, its header an icon square and
 * a title, the facts in InfoSections below.
 */
const InfoCard = ({ icon, title, action, children }: InfoCardProps) => (
  <Card padding='none' component='section'>
    <Box className='flex items-center justify-between gap-3 border-b border-line px-5 py-3'>
      <Box className='flex items-center gap-2'>
        <IconTile icon={icon} tone='primary' size='sm' />
        <Text component='h3' className='text-sm font-semibold text-default'>
          {title}
        </Text>
      </Box>
      {action}
    </Box>
    {children}
  </Card>
);

/** Two columns of InfoSections inside an InfoCard (one on phones). */
export const InfoGrid = ({ children }: { children: ReactNode }) => (
  <Box className='grid grid-cols-1 items-start gap-x-12 gap-y-6 px-5 py-4 md:grid-cols-2'>
    {children}
  </Box>
);

type InfoSectionProps = {
  title: string;
  rows: InfoRow[];
  /** Shown when there are no rows. */
  empty?: string;
};

/**
 * One group of facts: a title with a short bar of the brand colour, then
 * label/value rows (the label with its icon on the left, 40% wide).
 */
export const InfoSection = ({ title, rows, empty }: InfoSectionProps) => (
  <Box className='min-w-0'>
    <Box className='flex items-center gap-2 pb-2'>
      <Box className='h-4 w-[3px] shrink-0 rounded-full bg-primary' />
      <Text component='h4' className='text-sm font-semibold text-default'>
        {title}
      </Text>
    </Box>
    {rows.length === 0 ? (
      <Text className='border-t border-line py-3 text-sm text-secondary'>
        {empty}
      </Text>
    ) : (
      <Box component='dl'>
        {rows.map(({ label, value, icon: RowIcon }, i) => (
          <Box
            key={`${label}-${i}`}
            className='flex min-h-[44px] flex-col justify-center gap-0.5 border-t border-line py-2 sm:flex-row sm:items-center sm:gap-4'
          >
            <Box
              component='dt'
              className='flex min-w-0 items-center gap-1.5 text-sm font-semibold text-secondary sm:w-2/5 sm:shrink-0'
            >
              {RowIcon && (
                <RowIcon size={14} aria-hidden className='shrink-0' />
              )}
              <span className='break-words'>{label}</span>
            </Box>
            <Box
              component='dd'
              className='min-w-0 flex-1 break-words text-sm text-default'
            >
              {value}
            </Box>
          </Box>
        ))}
      </Box>
    )}
  </Box>
);

export default InfoCard;
