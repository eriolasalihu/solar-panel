import { Box, Text } from '@mantine/core';
import { Callout, SectionLabel } from '@/components/common';

// The week in two sentences, with the one step that matters most set
// apart, so it is the first thing read on the page.
const ReportSummary = ({
  summary,
  action,
}: {
  summary: string;
  action: string;
}) => (
  <Callout tone='primary' icon={null}>
    <SectionLabel>Si shkoi java</SectionLabel>
    <Text className='text-sm leading-relaxed text-default'>{summary}</Text>
    <Box className='mt-3 rounded-xl bg-surface p-3 ring-1 ring-primary/30'>
      <SectionLabel className='mb-1'>Hapi më i rëndësishëm</SectionLabel>
      <Text className='text-sm font-medium text-primary-fg'>{action}</Text>
    </Box>
  </Callout>
);

export default ReportSummary;
