import { Box, Drawer, Text } from '@mantine/core';
import { useFieldReportById } from '@/api/queries';
import { FIELD_PHASE_SHORT } from '@/config';
import { useIsMobile } from '@/hooks';
import type { FieldReport } from '@/interfaces';
import { formatDayLabel } from '@/utils';
import ReportDetail from './ReportDetail';

type ReportDrawerProps = {
  /** The report opened; null keeps the drawer closed. */
  report: FieldReport | null;
  onClose: () => void;
  total?: number | null;
  inProject?: boolean;
};

/**
 * A field report in a drawer from the right (full screen on phones),
 * following the fresh copy so a review shows at once; it closes after
 * "Prano" or "Kthe me shënim".
 */
const ReportDrawer = ({
  report,
  onClose,
  total,
  inProject,
}: ReportDrawerProps) => {
  const isMobile = useIsMobile();
  const { data } = useFieldReportById(report?.id ?? null);
  const fresh = report && (data?.id === report.id ? data : report);

  return (
    <Drawer
      opened={Boolean(report)}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 520}
      title={
        fresh && (
          <Box className='min-w-0'>
            <Text className='truncate text-lg font-semibold text-default'>
              {fresh.project.title}
            </Text>
            <Text className='text-[13px] text-secondary'>
              {FIELD_PHASE_SHORT[fresh.phase]} · {formatDayLabel(fresh.date)}
            </Text>
          </Box>
        )
      }
      classNames={{
        header: 'border-b border-line pt-[max(1rem,env(safe-area-inset-top))]',
        title: 'min-w-0',
        body: 'pt-4',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll', size: 'lg' }}
    >
      {fresh && (
        <ReportDetail
          report={fresh}
          total={total}
          inProject={inProject}
          onReviewed={onClose}
        />
      )}
    </Drawer>
  );
};

export default ReportDrawer;
