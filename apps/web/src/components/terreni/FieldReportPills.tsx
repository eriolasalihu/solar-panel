import { Box } from '@mantine/core';
import { IconAlertTriangle, IconPackage } from '@tabler/icons-react';
import { StatusPill, TagPill } from '@/components/common';
import { FIELD_REPORT_STATUS_LOOKS } from '@/config';
import type { FieldReport } from '@/interfaces';
import { reportHasNeeds, reportHasProblem } from './hubText';

/**
 * What a waiting report carries, as small pills: "Problem", "Kërkon
 * material", "Rregulluar (N)"; with none of them, "Për shqyrtim".
 */
const FieldReportPills = ({ report }: { report: FieldReport }) => {
  const problem = reportHasProblem(report);
  const needs = reportHasNeeds(report);
  const fixed = report.revision > 1;
  if (!problem && !needs && !fixed) {
    return (
      <StatusPill look={FIELD_REPORT_STATUS_LOOKS[report.status]} size='sm' />
    );
  }
  return (
    <Box component='span' className='inline-flex flex-wrap gap-1'>
      {problem && (
        <TagPill label='Problem' tone='danger' icon={IconAlertTriangle} />
      )}
      {needs && (
        <TagPill label='Kërkon material' tone='info' icon={IconPackage} />
      )}
      {fixed && (
        <TagPill label={`Rregulluar (${report.revision})`} tone='neutral' />
      )}
    </Box>
  );
};

export default FieldReportPills;
