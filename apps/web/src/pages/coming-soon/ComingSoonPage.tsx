import { Box, Button, Text, Title } from '@mantine/core';
import { IconArrowLeft, IconTools } from '@tabler/icons-react';
import { Link, useLocation } from 'react-router-dom';
import { IconTile } from '@/components/common';
import { navItemByPath } from '@/config';
import { ROUTE_PATHS } from '@/routes/paths';

// Shown for menu items listed in COMING_SOON_PATHS: the page exists in
// the code but isn't released yet.
const ComingSoonPage = () => {
  const { pathname } = useLocation();
  const item = navItemByPath(pathname);
  const PageIcon = item?.icon ?? IconTools;

  return (
    <Box className='mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center sm:py-24'>
      <IconTile icon={PageIcon} tone='primary' size='xl' ringed />
      <Text className='mt-6 text-sm font-semibold uppercase tracking-wider text-primary-fg'>
        Së shpejti
      </Text>
      <Title order={1} className='mt-2 text-3xl font-bold text-default'>
        {item?.label ?? 'Kjo faqe'}
      </Title>
      <Text className='mt-3 text-base text-secondary'>
        Kjo pjesë është duke u përgatitur dhe do të jetë gati së shpejti.
        Ndërkohë, punën e përditshme e gjeni te Sot, Projektet, Terreni dhe
        Stoku.
      </Text>
      <Button
        component={Link}
        to={ROUTE_PATHS.DASHBOARD}
        size='md'
        mt='xl'
        leftSection={<IconArrowLeft size={18} />}
      >
        Kthehu te Pasqyra
      </Button>
    </Box>
  );
};

export default ComingSoonPage;
