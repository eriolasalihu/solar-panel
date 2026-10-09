import { Box, Text } from '@mantine/core';
import { useFirstName } from '@/hooks';
import { formatLongDate, greeting } from '@/utils';

/**
 * "Mirëmëngjes, Edon" and today's date on one quiet line: the page's h1
 * is in the band above, so this greets without competing with it.
 */
const TodayGreeting = () => {
  const name = useFirstName();
  return (
    <Box className='flex flex-wrap items-baseline gap-x-3 gap-y-0.5'>
      <Text component='h2' className='text-lg font-semibold text-default'>
        {greeting()}
        {name ? `, ${name}` : ''}
      </Text>
      <Text className='text-sm text-secondary'>
        Sot është {formatLongDate(new Date())}.
      </Text>
    </Box>
  );
};

export default TodayGreeting;
