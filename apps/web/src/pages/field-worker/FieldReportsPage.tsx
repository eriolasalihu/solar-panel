import { Text, Title } from '@mantine/core';
import { IconClipboardList } from '@tabler/icons-react';
import { useMyFieldReports } from '@/api/queries';
import { EmptyState, LoadState } from '@/components/common';
import { MyReportCard } from '@/components/field';
import { FIELD_TEXT } from '@/config';
import { FieldReportStatus } from '@/interfaces';

/**
 * /terren/raportet — the worker's reports, newest first, with their
 * status and Rroni's notes; the returned ones first, to be fixed.
 * Statuses change live (useFieldEvents in the layout).
 */
const FieldReportsPage = () => {
  const reports = useMyFieldReports();
  const list = [...(reports.data ?? [])].sort(
    (a, b) =>
      Number(b.status === FieldReportStatus.RETURNED) -
        Number(a.status === FieldReportStatus.RETURNED) ||
      b.date.localeCompare(a.date) ||
      b.updatedAt.localeCompare(a.updatedAt),
  );
  const returned = list.filter(
    (r) => r.status === FieldReportStatus.RETURNED,
  ).length;

  return (
    <div className='flex flex-col gap-4'>
      <div>
        <Title order={1} className='text-3xl font-bold text-navy-fg'>
          Raportet e mia
        </Title>
        {returned > 0 && (
          <Text className='text-lg font-semibold text-danger-fg'>
            {returned === 1
              ? '1 raport duhet rregulluar'
              : `${returned} raporte duhen rregulluar`}
          </Text>
        )}
      </div>
      <LoadState
        loading={reports.isLoading}
        error={reports.error ? FIELD_TEXT.loadError : null}
        empty={
          list.length === 0 ? (
            <EmptyState icon={IconClipboardList} title='Ende asnjë raport'>
              Raportet që dërgon do të shfaqen këtu, me përgjigjen e
              inxhinierit.
            </EmptyState>
          ) : null
        }
      >
        <div className='flex flex-col gap-3'>
          {list.map((report) => (
            <MyReportCard key={report.id} report={report} />
          ))}
        </div>
      </LoadState>
    </div>
  );
};

export default FieldReportsPage;
