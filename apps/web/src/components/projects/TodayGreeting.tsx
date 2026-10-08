import { Box, Text, Title } from '@mantine/core';
import { useFirstName } from '@/hooks';
import { formatLongDate, greeting } from '@/utils';

/** "Mirëmëngjes, Edon" and today's date in words. */
const TodayGreeting = () => {
  const name = useFirstName();
  return (
    <Box>
      <Title order={2} className='text-2xl font-bold text-default sm:text-3xl'>
        {greeting()}
        {name ? `, ${name}` : ''}
      </Title>
      <Text className='mt-1 text-lg text-secondary'>
        Sot është {formatLongDate(new Date())}.
      </Text>
    </Box>
  );
};

export default TodayGreeting;
