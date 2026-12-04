import { ActionIcon, Box, Text } from '@mantine/core';
import { IconArrowLeft, IconCheck } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * The frame of the two phone screens (Ngarkimi, Pranimi): a navy band with
 * the way back, the title and one line under it; white cards below.
 */
export const PhoneHeader = ({
  title,
  subtitle,
  back,
}: {
  title: string;
  subtitle: string;
  back: string;
}) => (
  <Box className='-mx-4 -mt-4 mb-1 flex items-center gap-3 rounded-b-3xl bg-navy px-4 py-4 text-on-navy lg:mx-0 lg:mt-0 lg:rounded-3xl'>
    <ActionIcon
      component={Link}
      to={back}
      size={40}
      radius='md'
      variant='filled'
      className='!bg-white/10'
      aria-label='Kthehu'
    >
      <IconArrowLeft size={18} />
    </ActionIcon>
    <Box className='min-w-0'>
      <Text
        component='h1'
        className='text-lg font-bold leading-tight text-on-navy'
      >
        {title}
      </Text>
      <Text className='text-sm text-navy-muted'>{subtitle}</Text>
    </Box>
  </Box>
);

/** One white card of a phone screen. */
export const PhoneCard = ({
  title,
  children,
  note,
}: {
  title: string;
  children: ReactNode;
  note?: ReactNode;
}) => (
  <Box className='rounded-2xl border border-line bg-surface p-4'>
    <Text component='h2' className='mb-2 text-base font-bold text-default'>
      {title}
    </Text>
    {children}
    {note && <Text className='mt-2 text-xs text-secondary'>{note}</Text>}
  </Box>
);

/** A short list with green ticks («Rregullat e prodhuesit», «Ku vendosen»). */
export const CheckList = ({ lines }: { lines: string[] }) => (
  <Box component='ul' className='flex flex-col gap-2'>
    {lines.map((line) => (
      <Box
        component='li'
        key={line}
        className='flex gap-2 text-sm text-default'
      >
        <IconCheck
          size={16}
          className='mt-0.5 shrink-0 text-success-fg'
          aria-hidden
        />
        <span>{line}</span>
      </Box>
    ))}
  </Box>
);
