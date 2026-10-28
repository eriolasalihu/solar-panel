import { Box, SegmentedControl, Select, Text } from '@mantine/core';
import { IconMapPin } from '@tabler/icons-react';
import {
  DpPagination,
  EmptyState,
  LoadState,
  MasterDetail,
  SearchInput,
  SelectList,
} from '@/components/common';
import {
  DAMAGE_EMPTY,
  DAMAGE_LOCATIONS,
  DAMAGE_STATUS_LOOKS,
  DAMAGE_TEXT,
  STOCK_LOAD_ERRORS,
} from '@/config';
import { useDamagedTab, useOpenParam, usePagination } from '@/hooks';
import { DamageLocation, DamageStatus, type ListFilter } from '@/interfaces';
import { formatQuantity, pluralize, timeAgo } from '@/utils';
import DamageReportPanel from './DamageReportPanel';
import DamageReportsTable from './DamageReportsTable';
import DamageThumb from './DamageThumb';

const LOCATION_OPTIONS = Object.values(DamageLocation).map((value) => ({
  value,
  label: DAMAGE_LOCATIONS[value].short,
}));

/** Phones: 16px inputs (no zoom on focus) and 44px tall. */
const FIELD = { input: 'max-sm:h-11 max-sm:text-base' };

/**
 * "Dëmtuar": the status (with how many in each), then the reports in a
 * table; "Raporto dëm" is in the page header. A row opens the report like a product: the list
 * narrows to the left and the report (photos, decision, history) fills the
 * right. The open report is kept in `?damage=`.
 */
const StockDamagedTab = () => {
  const tab = useDamagedTab();
  const empty = DAMAGE_EMPTY[tab.status];
  const filtered = tab.search.trim() !== '' || tab.location !== null;
  const page = usePagination(tab.shown);
  const [openId, setOpen] = useOpenParam('damage');
  const openReport = tab.reports.find((r) => r.id === openId) ?? null;

  // On the right of the status row, as on "Produktet". Hidden on a phone
  // while a report is open (it shows the report alone).
  const filterFields = (
    <Box
      className={`flex flex-col gap-2 sm:flex-row sm:items-center ${
        openReport ? 'max-lg:hidden' : ''
      }`}
    >
      <Text
        aria-live='polite'
        className='order-last text-[13px] text-secondary sm:order-first'
      >
        {pluralize(tab.shown.length, 'raport', 'raporte')}
      </Text>
      <SearchInput
        value={tab.search}
        onChange={tab.setSearch}
        placeholder={DAMAGE_TEXT.search}
        label={DAMAGE_TEXT.searchLabel}
        className='sm:w-72'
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
    </Box>
  );

  return (
    <Box className='flex flex-col gap-4'>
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
                label: 'whitespace-nowrap px-3 text-sm max-sm:py-2',
              }}
            />
          </Box>
          {filterFields}
        </Box>
      </Box>

      <MasterDetail
        detail={
          openReport && (
            <DamageReportPanel
              report={openReport}
              onClose={() => setOpen(null)}
            />
          )
        }
        listTitle='Raportet'
        listFooter={<DpPagination pagination={page} compact />}
        list={
          <SelectList
            items={page.pageItems}
            getKey={(r) => r.id}
            selectedKey={openId}
            onSelect={setOpen}
            empty={
              <EmptyState>
                {filtered ? DAMAGE_TEXT.noMatch : empty.title}
              </EmptyState>
            }
            row={(r) => ({
              media: <DamageThumb report={r} />,
              title: r.product.name,
              subtitle: `${DAMAGE_LOCATIONS[r.location].short} · ${r.reportedBy.fullName} · ${timeAgo(r.createdAt)}`,
              value: formatQuantity(r.quantity, r.product.unit),
              status: DAMAGE_STATUS_LOOKS[r.status],
            })}
          />
        }
      >
        <LoadState
          loading={tab.loading}
          error={tab.failed ? STOCK_LOAD_ERRORS.damage : null}
          empty={
            tab.statusEmpty && (
              <EmptyState icon={empty.icon} title={empty.title}>
                {empty.text}
              </EmptyState>
            )
          }
        >
          <DamageReportsTable
            reports={page.pageItems}
            emptyText={filtered ? DAMAGE_TEXT.noMatch : empty.title}
            onOpen={(r) => setOpen(r.id)}
          />
          <DpPagination pagination={page} className='mt-3' />
        </LoadState>
      </MasterDetail>
    </Box>
  );
};

export default StockDamagedTab;
