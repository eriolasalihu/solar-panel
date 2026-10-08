import {
  Box,
  Button,
  SegmentedControl,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconMapPin, IconPlus, IconSearch } from '@tabler/icons-react';
import { EmptyState, KpiStrip, LoadState } from '@/components/common';
import {
  DAMAGE_EMPTY,
  DAMAGE_LOCATIONS,
  DAMAGE_SUMMARY_LABELS,
  DAMAGE_TEXT,
  STOCK_LOAD_ERRORS,
} from '@/config';
import { useDamagedTab, useStockActions, useStockPermissions } from '@/hooks';
import {
  DamageLocation,
  type ListFilter,
  type DamageStatus,
} from '@/interfaces';
import { pluralize } from '@/utils';
import DamageReportsTable from './DamageReportsTable';

const LOCATION_OPTIONS = Object.values(DamageLocation).map((value) => ({
  value,
  label: DAMAGE_LOCATIONS[value].short,
}));

/** Phones: 16px inputs (no zoom on focus) and 44px tall. */
const FIELD = { input: 'max-sm:h-11 max-sm:text-base' };

/**
 * "Malli i dëmtuar" as an admin list: the numbers, a toolbar (status,
 * search, place, "Raporto dëm"), then the reports in a table; a row
 * opens the detail drawer, where the manager decides.
 */
const StockDamagedTab = () => {
  const tab = useDamagedTab();
  const { canRequest } = useStockPermissions();
  const open = useStockActions();
  const empty = DAMAGE_EMPTY[tab.status];
  const filtered = tab.search.trim() !== '' || tab.location !== null;

  const reportButton = canRequest && (
    <Button
      size='sm'
      className='max-sm:h-11 max-sm:w-full'
      leftSection={<IconPlus size={16} aria-hidden />}
      onClick={() => open({ kind: 'damage' })}
    >
      {DAMAGE_TEXT.reportShort}
    </Button>
  );

  return (
    <Box className='flex flex-col gap-4'>
      <KpiStrip
        items={[
          {
            label: DAMAGE_SUMMARY_LABELS.waiting,
            value: tab.summary.waiting,
            tone: 'warning',
          },
          {
            label: DAMAGE_SUMMARY_LABELS.unitsOut,
            value: tab.summary.unitsOut,
            tone: 'danger',
          },
          {
            label: DAMAGE_SUMMARY_LABELS.decidedThisMonth,
            value: tab.summary.decidedThisMonth,
            tone: 'success',
          },
          {
            label: DAMAGE_SUMMARY_LABELS.total,
            value: tab.summary.total,
            tone: 'neutral',
          },
        ]}
      />

      <Box className='flex flex-col gap-3'>
        <Box className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
          <Box className='-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden'>
            <SegmentedControl
              aria-label='Statusi'
              value={tab.status}
              onChange={(v) => tab.setStatus(v as ListFilter<DamageStatus>)}
              data={tab.statuses.map((s) => ({
                value: s.value,
                label: (
                  <span>
                    {s.label}
                    <span className='ml-1.5 tabular-nums text-tertiary'>
                      {s.count}
                    </span>
                  </span>
                ),
              }))}
              classNames={{
                root: 'bg-surface-muted ring-1 ring-line',
                label: 'whitespace-nowrap px-3 text-sm max-sm:py-2',
              }}
            />
          </Box>
          {reportButton}
        </Box>
        <Box className='flex flex-col gap-2 sm:flex-row sm:items-center'>
          <TextInput
            size='sm'
            classNames={FIELD}
            className='sm:w-80'
            aria-label={DAMAGE_TEXT.searchLabel}
            placeholder={DAMAGE_TEXT.search}
            leftSection={<IconSearch size={16} aria-hidden />}
            value={tab.search}
            onChange={(e) => tab.setSearch(e.currentTarget.value)}
          />
          <Select
            size='sm'
            classNames={FIELD}
            className='sm:w-48'
            aria-label={DAMAGE_TEXT.locationLabel}
            placeholder={DAMAGE_TEXT.anyLocation}
            leftSection={<IconMapPin size={16} aria-hidden />}
            data={LOCATION_OPTIONS}
            clearable
            value={tab.location}
            onChange={(v) => tab.setLocation(v as DamageLocation | null)}
          />
          <Text
            aria-live='polite'
            className='text-[13px] text-secondary sm:ml-auto'
          >
            {pluralize(tab.shown.length, 'raport', 'raporte')}
          </Text>
        </Box>
      </Box>

      <LoadState
        loading={tab.loading}
        error={tab.failed ? STOCK_LOAD_ERRORS.damage : null}
        empty={
          tab.statusEmpty && (
            <EmptyState
              icon={empty.icon}
              title={empty.title}
              action={reportButton}
            >
              {empty.text}
            </EmptyState>
          )
        }
      >
        <DamageReportsTable
          reports={tab.shown}
          emptyText={filtered ? DAMAGE_TEXT.noMatch : empty.title}
        />
      </LoadState>
    </Box>
  );
};

export default StockDamagedTab;
