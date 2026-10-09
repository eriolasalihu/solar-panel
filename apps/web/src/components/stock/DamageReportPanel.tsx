import { Box } from '@mantine/core';
import { DetailPanel, StatusPill } from '@/components/common';
import { DAMAGE_LOCATIONS } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import { formatDayLabel, formatQuantity } from '@/utils';
import DamageDetails from './DamageDetails';
import DamageImpact from './DamageImpact';
import DamageThumb from './DamageThumb';

type DamageReportPanelProps = {
  report: IDamageReport;
  /** Closes the panel (phones: back to the list). */
  onClose: () => void;
};

/**
 * The right side of the damaged tab: the shared DetailPanel with the
 * report's header, then its photos, decision, facts and history.
 */
const DamageReportPanel = ({ report, onClose }: DamageReportPanelProps) => {
  const view = useDamageReportView(report);
  return (
    <DetailPanel
      media={<DamageThumb report={report} size='md' />}
      title={report.product.name}
      titleTo={stockProductPath(report.product.id)}
      meta={
        <>
          <span>
            {formatQuantity(report.quantity, report.product.unit)} ·{' '}
            {DAMAGE_LOCATIONS[report.location].short} ·{' '}
            {report.reportedBy.fullName},{' '}
            {formatDayLabel(report.createdAt, { time: true })}
          </span>
          <StatusPill look={view.look} size='sm' />
          {view.impact && <DamageImpact look={view.impact} />}
        </>
      }
      onClose={onClose}
    >
      <Box p='md'>
        <DamageDetails report={report} wide />
      </Box>
    </DetailPanel>
  );
};

export default DamageReportPanel;
