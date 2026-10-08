import { Box, Button, Group, Skeleton, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconFileDownload,
  IconRefresh,
  IconSend,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useDownloadReportPdf, useWeeklyReport } from '@/api/queries';
import { Callout, DpPageHeader } from '@/components/common';
import {
  PipelineByBlock,
  ReportCard,
  ReportSummary,
  SendReportModal,
  WeekAtAGlance,
  WeekPicker,
} from '@/components/reports';
import { useWeekPicker } from '@/hooks';
import { formatDate } from '@/utils';

const WeeklyReportPage = () => {
  const week = useWeekPicker();
  const {
    data: report,
    isLoading,
    isFetching,
    refetch,
    isError,
  } = useWeeklyReport(week.date);
  const downloadPdf = useDownloadReportPdf();
  const [sending, setSending] = useState(false);

  return (
    <>
      <DpPageHeader
        title='Raporti javor'
        description={
          report
            ? `${report.week.label}, përgatitur ${formatDate(report.generatedAt, 'EEEE d MMMM, HH:mm')} nga projektet, takimet dhe lista e pritjeve.`
            : 'Përgatitur nga projektet, takimet dhe lista e pritjeve.'
        }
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

      {isError && (
        <Callout tone='danger' role='alert' className='mt-4'>
          Raporti nuk u krijua. A po punon nestjs-api?
        </Callout>
      )}

      {isLoading || !report ? (
        <Skeleton mt='lg' height={360} />
      ) : (
        <>
          <ReportSummary summary={report.summary} action={report.action} />

          <Box className='mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3'>
            <ReportCard title='Çfarë lëvizi' tone='success'>
              {report.moved.length ? (
                <Box
                  component='ul'
                  className='flex flex-col gap-3 text-sm text-default'
                >
                  {report.moved.map((m, i) => (
                    <li key={i}>{m.text}</li>
                  ))}
                </Box>
              ) : (
                <Text className='text-sm text-secondary'>
                  Asgjë nuk lëvizi këtë javë.
                </Text>
              )}
            </ReportCard>

            <ReportCard title='Çfarë ka ngecur' tone='danger'>
              {report.stuck.length ? (
                <Box className='flex flex-col divide-y divide-line'>
                  {report.stuck.map((s, i) => (
                    <Box key={i} className='py-2.5 first:pt-0'>
                      <Text className='text-sm font-semibold text-default'>
                        {s.title}
                      </Text>
                      <Text className='text-xs text-secondary'>{s.detail}</Text>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Text className='text-sm text-secondary'>
                  Asgjë nuk ka ngecur.
                </Text>
              )}

              <Text className='mt-5 flex items-center gap-2 text-sm font-semibold text-default'>
                <IconAlertTriangle
                  size={16}
                  aria-hidden
                  className='text-warning-fg'
                />{' '}
                Rreziqet përpara
              </Text>
              {report.risks.length ? (
                <Box
                  component='ul'
                  className='mt-2 flex flex-col gap-2 text-sm text-default'
                >
                  {report.risks.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </Box>
              ) : (
                <Text className='mt-2 text-sm text-secondary'>
                  Nuk u gjetën rreziqe.
                </Text>
              )}
            </ReportCard>

            <ReportCard title='Projektet sipas bllokut'>
              <PipelineByBlock blocks={report.pipelineByBlock} />
              <Text className='mt-6 border-t border-line pt-4 font-semibold text-default'>
                Java me një shikim
              </Text>
              <WeekAtAGlance glance={report.glance} />
            </ReportCard>
          </Box>
        </>
      )}

      <SendReportModal
        opened={sending}
        date={week.date}
        onClose={() => setSending(false)}
      />
    </>
  );
};

export default WeeklyReportPage;
