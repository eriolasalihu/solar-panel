import { Box, Button } from '@mantine/core';
import { IconHandFinger, IconMessageReport } from '@tabler/icons-react';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';

/**
 * On a phone, the two most used actions stay at the bottom of the
 * screen, above the iPhone's home indicator. The page adds room for it.
 */
const ProfileActionBar = () => {
  const { open } = useProjectActions();
  return (
    <Box className='fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-surface px-[max(1rem,env(safe-area-inset-left))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-raised md:hidden'>
      <Button
        size='md'
        className='h-12 flex-1 px-2'
        leftSection={<IconMessageReport size={22} aria-hidden />}
        onClick={() => open({ kind: 'report' })}
      >
        {PROJECT_ACTIONS.report}
      </Button>
      <Button
        size='md'
        variant='light'
        className='h-12 flex-1 px-2'
        leftSection={<IconHandFinger size={22} aria-hidden />}
        onClick={() => open({ kind: 'material' })}
      >
        {PROJECT_ACTIONS.material}
      </Button>
    </Box>
  );
};

export default ProfileActionBar;
