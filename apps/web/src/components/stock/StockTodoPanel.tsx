import { Box, Button, Text } from '@mantine/core';
import { IconHandFinger } from '@tabler/icons-react';
import { useState } from 'react';
import { STOCK_ACTIONS, STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions, useStockPermissions, useStockTodo } from '@/hooks';
import { Callout, LoadState, Panel } from '@/components/common';
import StockTodoItem from './StockTodoItem';

/** How many to-dos show before «Shfaq të gjitha». */
const TODO_PREVIEW = 5;

const AllDone = ({ text }: { text: string }) => (
  <Callout tone='success'>
    <Text className='text-sm font-semibold'>{text}</Text>
  </Callout>
);

/**
 * "Çka duhet bërë sot": the first thing on the stock page. Each line is a
 * sentence with the one button that settles it.
 */
const StockTodoPanel = () => {
  const { canManage, canRequest } = useStockPermissions();
  const open = useStockActions();
  const { items, loading, failed } = useStockTodo();
  const [showAll, setShowAll] = useState(false);

  if (!canRequest) {
    return (
      <Panel title='Çka duhet bërë sot' compact>
        <Text className='text-sm text-default'>
          Ju mund ta shikoni stokun, por nuk mund të ndryshoni asgjë. Nëse ju
          duhet të kërkoni material, pyesni administratorin.
        </Text>
      </Panel>
    );
  }

  return (
    <Panel
      title={
        items.length > 0
          ? `Çka duhet bërë sot (${items.length})`
          : 'Çka duhet bërë sot'
      }
      compact
      action={
        // Managers have it in the page header already.
        !canManage && (
          <Button
            size='sm'
            leftSection={<IconHandFinger size={16} aria-hidden />}
            onClick={() => open({ kind: 'request' })}
          >
            {STOCK_ACTIONS.request}
          </Button>
        )
      }
    >
      <LoadState
        loading={loading}
        rows={2}
        error={failed ? STOCK_LOAD_ERRORS.overview : null}
        empty={
          items.length === 0 && (
            <AllDone
              text={
                canManage
                  ? 'Sot nuk ka asgjë për të bërë. ✓'
                  : `Nuk keni kërkesa të hapura. Kur ju duhet material, shtypni «${STOCK_ACTIONS.request}».`
              }
            />
          )
        }
      >
        <Box component='ul' className='divide-y divide-line'>
          {(showAll ? items : items.slice(0, TODO_PREVIEW)).map((todo) => (
            <StockTodoItem key={todo.key} todo={todo} />
          ))}
        </Box>
        {items.length > TODO_PREVIEW && (
          <Button
            mt='sm'
            size='xs'
            variant='subtle'
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? 'Shfaq më pak' : `Shfaq të gjitha (${items.length})`}
          </Button>
        )}
      </LoadState>
    </Panel>
  );
};

export default StockTodoPanel;
