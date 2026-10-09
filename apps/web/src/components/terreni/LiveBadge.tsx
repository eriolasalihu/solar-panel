import { Box, Text } from '@mantine/core';

/**
 * Whether the screen updates by itself: a green dot "Drejtpërdrejt" while
 * the live stream is on, else "Rifreskohet çdo 30 s".
 */
const LiveBadge = ({ live }: { live: boolean }) => (
  <Box
    className='flex items-center gap-1.5 rounded-full px-2.5 py-1 ring-1 ring-line'
    aria-live='polite'
  >
    <span
      aria-hidden
      className={`h-2 w-2 shrink-0 rounded-full ${
        live ? 'animate-pulse bg-success-solid' : 'bg-neutral-solid'
      }`}
    />
    <Text
      component='span'
      className='whitespace-nowrap text-xs font-medium text-secondary'
    >
      {live ? 'Drejtpërdrejt' : 'Rifreskohet çdo 30 s'}
    </Text>
  </Box>
);

export default LiveBadge;
