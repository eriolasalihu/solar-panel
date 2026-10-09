import { Anchor, Box, Button, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DetailRows, SectionLabel, StatusPill } from '@/components/common';
import { DAMAGE_LOCATIONS, DAMAGE_TEXT, STOCK_ACTIONS } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { projectPath, stockProductPath } from '@/routes/paths';
import { formatDayLabel, formatQuantity } from '@/utils';
import DamageDecisionPanel from './DamageDecisionPanel';
import DamageGallery from './DamageGallery';
import DamageImpact from './DamageImpact';
import DamageTimeline from './DamageTimeline';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <Box component='section' aria-labelledby={id}>
      <SectionLabel className='mb-2'>
        <span id={id}>{title}</span>
      </SectionLabel>
      {children}
    </Box>
  );
};

type DamageDetailsProps = {
  report: IDamageReport;
  /** In a wide panel: photos, description and decision left; facts and history right. */
  wide?: boolean;
};

/**
 * A damage report in full: photos, the decision while it waits, the
 * description, the facts and the history. Used in the drawer and in the
 * damaged tab's side panel.
 */
const DamageDetails = ({ report, wide = false }: DamageDetailsProps) => {
  const view = useDamageReportView(report);
  const { product } = report;

  const rows = [
    {
      label: 'Produkti',
      value: (
        <Anchor component={Link} to={stockProductPath(product.id)} inherit>
          {product.name}
        </Anchor>
      ),
    },
    { label: 'Kodi', value: <span className='font-mono'>{product.sku}</span> },
    { label: 'Sasia', value: formatQuantity(report.quantity, product.unit) },
    { label: 'Ku u gjet', value: DAMAGE_LOCATIONS[report.location].label },
    ...(report.shipment
      ? [{ label: 'Dërgesa', value: report.shipment.name }]
      : []),
    ...(report.project
      ? [
          {
            label: 'Projekti',
            value: (
              <Anchor
                component={Link}
                to={projectPath(report.project.id)}
                inherit
              >
                {report.project.title}
              </Anchor>
            ),
          },
        ]
      : []),
    { label: 'Raportoi', value: report.reportedBy.fullName },
    {
      label: 'Raportuar',
      value: formatDayLabel(report.createdAt, { time: true }),
    },
  ];

  const status = (
    <Box className='flex flex-wrap items-center gap-2'>
      <StatusPill look={view.look} size='sm' />
      {view.impact && <DamageImpact look={view.impact} />}
    </Box>
  );
  const story = (
    <>
      <DamageGallery key={report.id} report={report} />
      <Section title={DAMAGE_TEXT.description}>
        <Text className='whitespace-pre-line break-words text-sm text-default'>
          {report.description}
        </Text>
      </Section>
      {view.canDecide && (
        <Box className='rounded-xl bg-surface-muted p-3 ring-1 ring-line'>
          <DamageDecisionPanel report={report} />
        </Box>
      )}
    </>
  );
  const record = (
    <>
      <DetailRows title={DAMAGE_TEXT.drawerFacts} rows={rows} size='sm' />
      <Section title={DAMAGE_TEXT.timeline}>
        <DamageTimeline report={report} />
      </Section>
      {view.canDelete && (
        <Box className='border-t border-line pt-4'>
          <Button
            variant='subtle'
            color='danger'
            className='max-sm:h-11'
            leftSection={<IconTrash size={16} aria-hidden />}
            onClick={view.remove}
          >
            {STOCK_ACTIONS.deleteDamage}
          </Button>
        </Box>
      )}
    </>
  );

  if (wide) {
    return (
      <Box className='grid gap-6 xl:grid-cols-2'>
        <Box className='flex min-w-0 flex-col gap-5'>{story}</Box>
        <Box className='flex min-w-0 flex-col gap-5'>{record}</Box>
      </Box>
    );
  }

  return (
    <Box className='flex flex-col gap-6 pb-[max(1rem,env(safe-area-inset-bottom))]'>
      {status}
      {story}
      {record}
    </Box>
  );
};

export default DamageDetails;
