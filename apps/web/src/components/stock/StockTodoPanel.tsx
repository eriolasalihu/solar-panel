import { Box, Button, Text } from '@mantine/core';
import { IconHandFinger } from '@tabler/icons-react';
import { STOCK_ACTIONS, STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions, useStockPermissions, useStockTodo } from '@/hooks';
import { Callout, LoadState, Panel } from '@/components/common';
import StockTodoItem from './StockTodoItem';

const AllDone = ({ text }: { text: string }) => (
  <Callout tone='success'>
    <Text className='text-lg font-semibold'>{text}</Text>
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

  if (!canRequest) {
    return (
      <Panel title='Çka duhet bërë sot'>
        <Text className='text-lg text-default'>
          Ju mund ta shikoni stokun, por nuk mund të ndryshoni asgjë. Nëse ju
          duhet të kërkoni material, pyesni administratorin.
        </Text>
      </Panel>
    );
  }

  return (
    <Panel
      title='Çka duhet bërë sot'
      description={
        canManage
          ? 'Kërkesat që presin përgjigjen tuaj, malli i dëmtuar që pret vendimin, produktet që duhen porositur dhe malli që pritet.'
          : 'Kërkesat tuaja për material dhe çka u vendos për to.'
      }
      action={
        // Managers have it in the page header already.
        !canManage && (
          <Button
            size='lg'
            leftSection={<IconHandFinger size={22} aria-hidden />}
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
          {items.map((todo) => (
            <StockTodoItem key={todo.key} todo={todo} />
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default StockTodoPanel;
