import { Box, Button, Group, Skeleton } from '@mantine/core';
import { IconFileDownload, IconRefresh, IconSend } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useCompanyReport,
  useDownloadReportPdf,
  useDownloadStockWeekPdf,
  useStockWeekReport,
} from '@/api/queries';
import { Callout, DpPageHeader } from '@/components/common';
import {
  ReportStockWeek,
  ReportWeek,
  SendReportModal,
  WeekPicker,
} from '@/components/reports';
import { REPORT_LOAD_ERROR } from '@/config';
import { useIsLogistics, useWeekPicker } from '@/hooks';

/** The shape of the report while the week loads: a row of tiles, then two cards. */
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

// "Raporti javor": the company's week on one page, only what the week
// changed and what to act on; the projects, money and stock have their
// own pages. The PDF and the email still come from the weekly endpoint.
const WeeklyReportPage = () => {
  const week = useWeekPicker();
  // The stock manager's week is the stock alone, without the company's
  // PDF and email: he fetches only the week's stock (the API refuses him
  // the company report), everyone else the whole report.
  const logistics = useIsLogistics();
  const company = useCompanyReport(week.date, !logistics);
  const stockWeek = useStockWeekReport(week.date, logistics);
  const { isLoading, isFetching, refetch, isError } = logistics
    ? stockWeek
    : company;
  const label = (logistics ? stockWeek.data : company.data)?.week.label;
  const downloadPdf = useDownloadReportPdf();
  const downloadStockPdf = useDownloadStockWeekPdf();
  const [sending, setSending] = useState(false);

  return (
    <>
      <Box className='mb-4 flex flex-col gap-3'>
        <DpPageHeader
          title='Raporti javor'
          description={
            logistics
              ? 'Stoku këtë javë: kërkesat, çka mungon dhe malli që vjen.'
              : 'Çka ndodhi këtë javë dhe çka duhet bërë: lëvizjet, pengesat, terreni dhe stoku.'
          }
          action={
            <Group gap='xs'>
              {/* The stock manager's own PDF: the week's stock. */}
              {logistics && (
                <Button
                  leftSection={<IconFileDownload size={16} />}
                  loading={downloadStockPdf.isPending}
                  onClick={() => downloadStockPdf.mutate(week.date)}
                >
                  Shkarko PDF
                </Button>
              )}
              {!logistics && (
                <>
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
                </>
              )}
              <Button
                variant={logistics ? 'default' : 'filled'}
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
          label={label ?? null}
          isThisWeek={week.isThisWeek}
          onPrevious={week.previous}
          onNext={week.next}
          onThisWeek={week.goToThisWeek}
        />
      </Box>

      {isError && (
        <Callout tone='danger' role='alert' className='mb-4'>
          {REPORT_LOAD_ERROR}
        </Callout>
      )}

      {logistics && stockWeek.data ? (
        <ReportStockWeek report={stockWeek.data} />
      ) : !logistics && company.data ? (
        <ReportWeek report={company.data} />
      ) : (
        isLoading && <ReportSkeleton />
      )}

      {!logistics && (
        <SendReportModal
          opened={sending}
          date={week.date}
          onClose={() => setSending(false)}
        />
      )}
    </>
  );
};

export default WeeklyReportPage;
