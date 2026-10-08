import { Box, Progress, Text } from '@mantine/core';

/** "Duke ngarkuar… 45%" with a bar; nothing while idle. */
const UploadProgress = ({ percent }: { percent: number | null }) =>
  percent === null ? null : (
    <Box aria-live='polite'>
      <Text className='mb-1 text-base font-medium text-default'>
        Duke ngarkuar… {percent}%
      </Text>
      <Progress
        value={percent}
        size='lg'
        radius='xl'
        aria-label='Ngarkimi'
        animated={percent < 100}
      />
    </Box>
  );

export default UploadProgress;
