import { Box, Button, TextInput } from '@mantine/core';
import { IconAlertOctagon, IconPlus, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { useEngineerProjects, useEngineerStock } from '@/api/queries';
import { Card, DpPageHeader, EmptyState, LoadState } from '@/components/common';
import {
  ConfirmPickupModal,
  EngineerDamageModal,
  EngineerSection,
  MaterialRequestCard,
  ReserveModal,
  StockItemList,
} from '@/components/engineer';
import {
  ENGINEER_BUTTON,
  ENGINEER_LOAD_ERRORS,
  ENGINEER_TEXT,
  STOCK_ACTIONS,
} from '@/config';
import { useSearch, useStockPermissions } from '@/hooks';
import type { IEngineerStockItem, IMaterialRequest } from '@/interfaces';

const fields = (item: IEngineerStockItem) => [item.name];

// "Stoku": reserving for a project first, then the engineer's requests to
// Besi (confirming a pickup once approved), then what is free.
const EngineerStockPage = () => {
  const { data: stock, isLoading, isError } = useEngineerStock();
  const { data: projects = [] } = useEngineerProjects();
  const items = stock?.items ?? [];
  const { search, setSearch, results } = useSearch(items, fields);
  const [reserving, setReserving] = useState(false);
  const [confirming, setConfirming] = useState<IMaterialRequest | null>(null);
  const [reportingDamage, setReportingDamage] = useState(false);
  const { canRequest } = useStockPermissions();

  return (
    <>
      <DpPageHeader title='Stoku' className='mb-6' />
      <Button
        size='lg'
        fullWidth
        leftSection={<IconPlus size={22} aria-hidden />}
        onClick={() => setReserving(true)}
        {...ENGINEER_BUTTON.ink}
      >
        Rezervo për projekt
      </Button>
      {canRequest && (
        <Button
          size='lg'
          fullWidth
          mt='sm'
          variant='default'
          leftSection={<IconAlertOctagon size={22} aria-hidden />}
          onClick={() => setReportingDamage(true)}
        >
          {STOCK_ACTIONS.reportDamage}
        </Button>
      )}

      <LoadState
        loading={isLoading}
        error={isError ? ENGINEER_LOAD_ERRORS.stock : null}
        empty={null}
        rows={6}
      >
        <EngineerSection title='Kërkesat e tua'>
          {stock && stock.requests.length > 0 ? (
            <Box component='ul' className='flex flex-col gap-3'>
              {stock.requests.map((r) => (
                <li key={r.id}>
                  <MaterialRequestCard request={r} onConfirm={setConfirming} />
                </li>
              ))}
            </Box>
          ) : (
            <EmptyState>{ENGINEER_TEXT.requestsEmpty}</EmptyState>
          )}
        </EngineerSection>

        <EngineerSection title='Artikujt'>
          <TextInput
            size='md'
            type='search'
            className='mb-3'
            aria-label='Kërko artikullin'
            placeholder='Kërko artikullin…'
            leftSection={<IconSearch size={20} aria-hidden />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          {results.length === 0 ? (
            <EmptyState>{ENGINEER_TEXT.stockSearchEmpty}</EmptyState>
          ) : (
            <Card padding='none' className='pb-2 pt-3'>
              <StockItemList items={results} />
            </Card>
          )}
        </EngineerSection>
      </LoadState>

      <ReserveModal
        opened={reserving}
        onClose={() => setReserving(false)}
        projects={projects}
        items={items}
      />
      <EngineerDamageModal
        opened={reportingDamage}
        onClose={() => setReportingDamage(false)}
      />
      <ConfirmPickupModal
        request={confirming}
        onClose={() => setConfirming(null)}
      />
    </>
  );
};

export default EngineerStockPage;
