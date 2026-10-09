import { Box, Button, Group, Skeleton, Tabs } from '@mantine/core';
import { IconFileDownload, IconRefresh, IconSend } from '@tabler/icons-react';
import { useState, type ComponentType } from 'react';
import { useCompanyReport, useDownloadReportPdf } from '@/api/queries';
import { Callout, DpPageHeader } from '@/components/common';
import {
  ReportBlockersTab,
  ReportMoneyTab,
  ReportOverviewTab,
  ReportProjectsTab,
  ReportSalesTab,
  ReportStockTab,
  SendReportModal,
  WeekPicker,
} from '@/components/reports';
import { REPORT_LOAD_ERROR, type ReportTab } from '@/config';
import { useReportTab, useWeekPicker } from '@/hooks';
import type { ICompanyReport } from '@/interfaces';

const TAB_CONTENT: Record<
  ReportTab,
  ComponentType<{ report: ICompanyReport }>
> = {
  overview: ReportOverviewTab,
  sales: ReportSalesTab,
  projects: ReportProjectsTab,
  money: ReportMoneyTab,
  stock: ReportStockTab,
  blockers: ReportBlockersTab,
};

/** The shape of a tab while the week loads: a row of tiles, then two cards. */
const ReportSkeleton = () => (
  <Box
    aria-busy='true'
    aria-label='Duke u ngarkuar'
    className='flex flex-col gap-4'
  >
    <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} height={104} radius='lg' />
      ))}
    </Box>
    <Box className='grid gap-4 lg:grid-cols-2'>
      <Skeleton height={260} radius='lg' />
      <Skeleton height={260} radius='lg' />
    </Box>
  </Box>
);

// "Raport": the company's week in six tabs, all from one request. The PDF
// and the email still come from the weekly endpoint.
const WeeklyReportPage = () => {
  const week = useWeekPicker();
  const { tabs, tab, setTab } = useReportTab();
  const {
    data: report,
    isLoading,
    isFetching,
    refetch,
    isError,
  } = useCompanyReport(week.date);
  const downloadPdf = useDownloadReportPdf();
  const [sending, setSending] = useState(false);

  return (
    <>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as ReportTab)}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[44px] whitespace-nowrap px-3 text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
        }}
      >
        {/* The page's band: title, the actions, the week, then the tabs,
            white from edge to edge above the content (as on Stoku). */}
        <Box className='-mx-4 -mt-4 mb-4 bg-surface px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Raport'
            description='Si shkoi java në kompani: shitja, projektet, paratë dhe stoku, nga të dhënat e aplikacionit.'
            action={
              <Group gap='xs'>
                <Button
                  variant='default'
                  leftSection={<IconFileDownload size={16} />}
                  loading={downloadPdf.isPending}
                  onClick={() => downloadPdf.mutate(week.date)}
                >
                  Shkarko PDF
                </Button>
                <Button
                  variant='default'
                  leftSection={<IconSend size={16} />}
                  onClick={() => setSending(true)}
                >
                  Dërgoje te ekipi
                </Button>
                <Button
                  leftSection={<IconRefresh size={16} />}
                  loading={isFetching}
                  onClick={() => void refetch()}
                >
                  Rigjenero
                </Button>
              </Group>
            }
          />
          <WeekPicker
            label={report?.week.label ?? null}
            isThisWeek={week.isThisWeek}
            onPrevious={week.previous}
            onNext={week.next}
            onThisWeek={week.goToThisWeek}
          />
          <Tabs.List mt='md'>
            {tabs.map(({ value, label, icon: TabIcon }) => (
              <Tabs.Tab
                key={value}
                value={value}
                leftSection={<TabIcon size={18} aria-hidden />}
              >
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Box>

        {isError && (
          <Callout tone='danger' role='alert' className='mb-4'>
            {REPORT_LOAD_ERROR}
          </Callout>
        )}

        {tabs.map(({ value }) => {
          const Content = TAB_CONTENT[value];
          return (
            <Tabs.Panel key={value} value={value}>
              {report ? (
                <Content report={report} />
              ) : (
                isLoading && <ReportSkeleton />
              )}
            </Tabs.Panel>
          );
        })}
      </Tabs>

      <SendReportModal
        opened={sending}
        date={week.date}
        onClose={() => setSending(false)}
      />
    </>
  );
};

export default WeeklyReportPage;
