import { Anchor, Box, Button, Drawer, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useDamageReports } from '@/api/queries';
import { DetailRows, SectionLabel, StatusPill } from '@/components/common';
import { DAMAGE_LOCATIONS, DAMAGE_TEXT, STOCK_ACTIONS } from '@/config';
import { useDamageReportView, useIsMobile } from '@/hooks';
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

const DamageDetails = ({ report }: { report: IDamageReport }) => {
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

  return (
    <Box className='flex flex-col gap-6 pb-[max(1rem,env(safe-area-inset-bottom))] [&_dd]:text-sm [&_dt]:text-sm'>
      <Box className='flex flex-wrap items-center gap-2'>
        <StatusPill look={view.look} size='sm' />
        {view.impact && <DamageImpact look={view.impact} />}
      </Box>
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
      <DetailRows title={DAMAGE_TEXT.drawerFacts} rows={rows} />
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
    </Box>
  );
};

type DamageDetailDrawerProps = {
  /** The report opened; null keeps the drawer closed. */
  report: IDamageReport | null;
  onClose: () => void;
};

/**
 * A damage report in a drawer from the right (full screen on phones):
 * photos, the decision while it waits, the description, the facts and
 * the history. It follows the fresh list, so a decision shows at once.
 */
const DamageDetailDrawer = ({ report, onClose }: DamageDetailDrawerProps) => {
  const isMobile = useIsMobile();
  const { data } = useDamageReports(report ? undefined : null);
  const fresh = report && (data?.find((r) => r.id === report.id) ?? report);

  return (
    <Drawer
      opened={Boolean(report)}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 480}
      title={
        fresh && (
          <Box className='min-w-0'>
            <Text className='truncate text-lg font-semibold text-default'>
              {fresh.product.name}
            </Text>
            <Text className='text-[13px] text-secondary'>
              {formatQuantity(fresh.quantity, fresh.product.unit)} ·{' '}
              {DAMAGE_LOCATIONS[fresh.location].short}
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
      {fresh && <DamageDetails report={fresh} />}
    </Drawer>
  );
};

export default DamageDetailDrawer;
