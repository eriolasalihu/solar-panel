import { Box, Button, Group, Skeleton } from '@mantine/core';
import { format, parseISO } from 'date-fns';
import { sq } from 'date-fns/locale';
import { IconFileDownload, IconRefresh, IconSend } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useCompanyReport,
  useDownloadReportPdf,
  useDownloadStockWeekPdf,
  useStockWeekReport,
} from '@/api/queries';
import { Callout, DpPageHeader, TagPill } from '@/components/common';
import {
  ReportStockWeek,
  ReportWeek,
  SendReportModal,
  WeekPicker,
} from '@/components/reports';
import { REPORT_LOAD_ERROR } from '@/config';
import { AwayWeekLine } from '@/features/employee-profile/components';
import { FazatWeekReport } from '@/features/fazat-reads/components';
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
  const data = logistics ? stockWeek.data : company.data;
  const label = data?.week.label;
  // The stock week carries no date of its own; the company report does.
  const generatedAt = logistics ? null : (company.data?.generatedAt ?? null);
  const downloadPdf = useDownloadReportPdf();
  const downloadStockPdf = useDownloadStockWeekPdf();
  const [sending, setSending] = useState(false);

  return (
    <>
      <Box className='mb-6'>
        <DpPageHeader
          title='Raporti javor'
          aside={
            <Box className='flex flex-wrap items-center gap-2.5'>
              <WeekPicker
                label={label ?? null}
                isThisWeek={week.isThisWeek}
                onPrevious={week.previous}
                onNext={week.next}
                onThisWeek={week.goToThisWeek}
              />
              {generatedAt && (
                <TagPill
                  tone='success'
                  label={`Gjeneruar ${format(parseISO(generatedAt), 'EEEE dd.MM, HH:mm', { locale: sq }).toLowerCase()}`}
                />
              )}
            </Box>
          }
          action={
            <Group gap='xs'>
              <Button
                variant='default'
                leftSection={<IconRefresh size={16} />}
                loading={isFetching}
                onClick={() => void refetch()}
              >
                Rigjenero
              </Button>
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
                    leftSection={<IconSend size={16} />}
                    onClick={() => setSending(true)}
                  >
                    Dërgoje te ekipi
                  </Button>
                </>
              )}
            </Group>
          }
        />
      </Box>

      {isError && (
        <Callout tone='danger' role='alert' className='mb-4'>
          {REPORT_LOAD_ERROR}
        </Callout>
      )}

      <AwayWeekLine monday={week.date} />

      {logistics && stockWeek.data ? (
        <ReportStockWeek report={stockWeek.data} />
      ) : !logistics && company.data ? (
        <ReportWeek report={company.data} />
      ) : (
        isLoading && <ReportSkeleton />
      )}

      {/* Fazat dhe përgjegjësit: late phases per person, blocked phases. */}
      <FazatWeekReport />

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
