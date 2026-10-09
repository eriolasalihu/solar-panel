import {
  Box,
  Button,
  SegmentedControl,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconCircleCheck,
  IconClock,
  IconFileAlert,
  IconMapPin,
  IconPackageOff,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import {
  DpPagination,
  EmptyState,
  LoadState,
  MasterDetail,
  SelectList,
  StatCard,
} from '@/components/common';
import {
  DAMAGE_EMPTY,
  DAMAGE_LOCATIONS,
  DAMAGE_STATUS_LOOKS,
  DAMAGE_SUMMARY_LABELS,
  DAMAGE_TEXT,
  STOCK_LOAD_ERRORS,
} from '@/config';
import {
  useDamagedTab,
  useOpenParam,
  usePagination,
  useStockActions,
  useStockPermissions,
} from '@/hooks';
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
 * "Malli i dëmtuar": the numbers, a toolbar (status, "Raporto dëm"), then
 * the reports in a table. A row opens the report like a product: the list
 * narrows to the left and the report (photos, decision, history) fills the
 * right. The open report is kept in `?damage=`.
 */
const StockDamagedTab = () => {
  const tab = useDamagedTab();
  const { canRequest } = useStockPermissions();
  const open = useStockActions();
  const empty = DAMAGE_EMPTY[tab.status];
  const filtered = tab.search.trim() !== '' || tab.location !== null;
  const page = usePagination(tab.shown);
  const [openId, setOpen] = useOpenParam('damage');
  const openReport = tab.reports.find((r) => r.id === openId) ?? null;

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

  // Wide: in a row with the count. Beside an open report: stacked.
  const filterFields = (
    <Box
      className={
        openReport
          ? 'flex flex-col gap-2 [&>*]:!w-full'
          : 'flex flex-col gap-2 sm:flex-row sm:items-center'
      }
    >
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
  );

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconClock}
          label={DAMAGE_SUMMARY_LABELS.waiting}
          value={tab.summary.waiting}
          note='presin vendimin tuaj'
          tone={tab.summary.waiting > 0 ? 'warning' : 'neutral'}
          highlight={tab.summary.waiting > 0}
          onClick={() => tab.setStatus(DamageStatus.REPORTED)}
        />
        <StatCard
          layout='tile'
          icon={IconPackageOff}
          label={DAMAGE_SUMMARY_LABELS.unitsOut}
          value={tab.summary.unitsOut}
          note='nuk mund të merren nga depoja'
          tone={tab.summary.unitsOut > 0 ? 'danger' : 'neutral'}
          highlight={tab.summary.unitsOut > 0}
        />
        <StatCard
          layout='tile'
          icon={IconCircleCheck}
          label={DAMAGE_SUMMARY_LABELS.decidedThisMonth}
          value={tab.summary.decidedThisMonth}
          note='riparuar, kthyer ose humbje'
          tone='success'
        />
        <StatCard
          layout='tile'
          icon={IconFileAlert}
          label={DAMAGE_SUMMARY_LABELS.total}
          value={tab.summary.total}
          note='që nga fillimi'
          tone='neutral'
          onClick={() => tab.setStatus('ALL')}
        />
      </Box>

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
        filters={filterFields}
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
        {filterFields}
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
