import { Button } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useStockActivity } from '@/api/queries';
import { RECENT_ACTIVITY_LIMIT, STOCK_LOAD_ERRORS } from '@/config';
import { LoadState, Panel } from '@/components/common';
import ActivityList from './ActivityList';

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
      description='Mall që hyri, mall që u mor dhe kërkesat e fundit.'
      action={
        <Button
          component={Link}
          to='?tab=movements'
          size='md'
          variant='light'
          leftSection={<IconHistory size={20} aria-hidden />}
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
        <ActivityList items={data} />
      </LoadState>
    </Panel>
  );
};

export default RecentActivityPanel;
