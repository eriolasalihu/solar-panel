import { Button } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useStockActivity } from '@/api/queries';
import { RECENT_ACTIVITY_LIMIT, STOCK_LOAD_ERRORS } from '@/config';
import { LoadState, Panel } from '@/components/common';
import ActivityFeed from './ActivityFeed';

/** The latest movements and requests, all products. */
const RecentActivityPanel = () => {
  const {
    data = [],
    isLoading,
    isError,
  } = useStockActivity({
    limit: RECENT_ACTIVITY_LIMIT,
  });

  return (
    <Panel
      title='Çka ndodhi së fundi'
      compact
      action={
        <Button
          component={Link}
          to='?tab=movements'
          size='xs'
          variant='subtle'
          leftSection={<IconHistory size={14} aria-hidden />}
        >
          Shiko gjithë historikun
        </Button>
      }
    >
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.activity : null}
        empty={data.length === 0 ? 'Ende nuk ka ndodhur asgjë në depo.' : null}
      >
        <ActivityFeed items={data} />
      </LoadState>
    </Panel>
  );
};

export default RecentActivityPanel;
