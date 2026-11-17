import { Box, Button, Text } from '@mantine/core';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Callout, Card, LoadState } from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import type { CustomsTab } from '@/routes/paths';
import { formatDate } from '@/utils/formatDate';
import { useCustoms } from './customs/hooks/useCustoms';
import { useCustomsAccess } from './customs/hooks/useCustomsAccess';
import { quantitiesOf } from './customs/model/customsMath';
import {
  attentionList,
  openReleases,
  productRows,
  waitingProjects,
} from './customs/model/customsView';
import CustomsStatCards from './customs/parts/CustomsStatCards';
import ProductsTab from './customs/parts/ProductsTab';
import ReleasesTab from './customs/parts/ReleasesTab';
import ReserveModal from './customs/parts/ReserveModal';
import ShipmentsTab from './customs/parts/ShipmentsTab';
import { AttentionCard, WaitingProjectsCard } from './customs/parts/SideCards';

const TABS: { value: CustomsTab; label: string }[] = [
  { value: 'produktet', label: 'Produktet' },
  { value: 'dergesat', label: 'Dërgesat' },
  { value: 'levizje', label: 'Në lëvizje' },
];

const isTab = (value: string | null): value is CustomsTab =>
  TABS.some((t) => t.value === value);

/**
 * "Stoku doganor" (U23, U24): how much is in customs, how much of it is
 * free, and which projects are waiting. Four number cards, then the
 * products, shipments and open releases in three tabs, with the waiting
 * projects and what needs attention beside them. The products and their
 * quantities are real; shipments, reservations and releases are example
 * data in this round (customs/api/customsMock.ts).
 */
const CustomsStockTab = () => {
  const { state, projects, today, isLoading, isError, updatedAt } =
    useCustoms();
  const access = useCustomsAccess();
  const [params, setParams] = useSearchParams();
  const [reserving, setReserving] = useState<number | null>(null);

  const requested = params.get('skeda');
  const tab: CustomsTab = isTab(requested) ? requested : 'produktet';
  const setTab = (next: CustomsTab) => {
    const copy = new URLSearchParams(params);
    if (next === 'produktet') {
      copy.delete('skeda');
    } else {
      copy.set('skeda', next);
    }
    setParams(copy, { replace: true });
  };

  const empty = state !== null && state.products.length === 0;
  const rows = state ? productRows(state) : [];
  const releases = state ? openReleases(state) : [];
  const counts: Record<CustomsTab, number> = {
    produktet: rows.length,
    dergesat: state?.shipments.length ?? 0,
    levizje: releases.length,
  };
  const reservingProduct =
    state?.products.find((p) => p.id === reserving) ?? null;

  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.products : null}
      empty={
        empty &&
        'Ende nuk ka mall në stokun doganor. Shtojeni me «Shto dërgesë doganore».'
      }
    >
      {state && (
        <Box className='flex flex-col gap-4 [&>*]:mt-0'>
          <Callout tone='info' title='Pamje paraprake'>
            Produktet dhe sasitë janë të vërteta. Dërgesat, rezervimet, kërkesat
            dhe shumat e doganës janë shembull, derisa të lidhen me sistemin.
            Asgjë nga këto nuk ruhet.
          </Callout>

          <CustomsStatCards state={state} seesAmounts={access.seesAmounts} />

          <Box className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]'>
            <Card padding='none' className='min-w-0 overflow-hidden'>
              <Box className='flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-3 py-3 sm:px-4'>
                <Box
                  role='tablist'
                  aria-label='Stoku doganor'
                  // On a phone the three tabs share one row.
                  className='flex gap-1 max-sm:grid max-sm:w-full max-sm:grid-cols-3'
                >
                  {TABS.map(({ value, label }) => (
                    <Button
                      key={value}
                      size='sm'
                      className='max-sm:!px-1 max-sm:!text-[13px]'
                      role='tab'
                      id={`customs-tab-${value}`}
                      aria-controls='customs-tabpanel'
                      aria-selected={tab === value}
                      // One tab stop; the arrow keys move between the tabs.
                      tabIndex={tab === value ? 0 : -1}
                      onKeyDown={(event) => {
                        const move =
                          event.key === 'ArrowRight'
                            ? 1
                            : event.key === 'ArrowLeft'
                              ? -1
                              : 0;
                        const next =
                          TABS[
                            (TABS.findIndex((t) => t.value === value) +
                              move +
                              TABS.length) %
                              TABS.length
                          ];
                        if (move !== 0 && next) {
                          setTab(next.value);
                          document
                            .getElementById(`customs-tab-${next.value}`)
                            ?.focus();
                        }
                      }}
                      variant={tab === value ? 'filled' : 'subtle'}
                      onClick={() => setTab(value)}
                    >
                      {label} · {counts[value]}
                    </Button>
                  ))}
                </Box>
                {updatedAt > 0 && (
                  <Text className='ml-auto text-caption text-secondary max-sm:w-full max-sm:text-right'>
                    Përditësuar sot, {formatDate(new Date(updatedAt), 'HH:mm')}
                  </Text>
                )}
              </Box>
              <Box
                role='tabpanel'
                id='customs-tabpanel'
                aria-labelledby={`customs-tab-${tab}`}
              >
                {tab === 'produktet' && (
                  <ProductsTab
                    rows={rows}
                    releases={state.releases}
                    today={today}
                    canRequest={access.canRequest}
                    onReserve={setReserving}
                  />
                )}
                {tab === 'dergesat' && (
                  <ShipmentsTab
                    shipments={state.shipments}
                    products={state.products}
                    releases={state.releases}
                    today={today}
                    seesAmounts={access.seesAmounts}
                  />
                )}
                {tab === 'levizje' && (
                  <ReleasesTab releases={releases} products={state.products} />
                )}
              </Box>
            </Card>

            <Box className='flex flex-col gap-4'>
              <WaitingProjectsCard
                waiting={waitingProjects(state)}
                canRequest={access.canRequest}
              />
              <AttentionCard items={attentionList(state, today)} />
            </Box>
          </Box>

          <ReserveModal
            product={reservingProduct}
            free={
              reservingProduct
                ? quantitiesOf(reservingProduct.id, state).free
                : 0
            }
            projects={projects}
            today={today}
            onClose={() => setReserving(null)}
          />
        </Box>
      )}
    </LoadState>
  );
};

export default CustomsStockTab;
