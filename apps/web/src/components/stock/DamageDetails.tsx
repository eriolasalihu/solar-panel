import { Anchor, Box, Button, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconBriefcase,
  IconCalendar,
  IconMapPin,
  IconQuote,
  IconTrash,
  IconTruckDelivery,
  IconUser,
  type Icon,
} from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconTile, SectionLabel, StatusPill } from '@/components/common';
import { DAMAGE_LOCATIONS, DAMAGE_TEXT, STOCK_ACTIONS } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { projectPath, stockProductPath } from '@/routes/paths';
import { formatDayLabel } from '@/utils';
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
 * A damage report, short: its state, who reported it, when and for which
 * project in one line; the damage photos (only when there are some); what
 * happened in the reporter's words; the decision while it waits, or the
 * history once decided.
 */
const DamageDetails = ({ report, wide = false }: DamageDetailsProps) => {
  const view = useDamageReportView(report);
  const { product } = report;
  const waiting = view.canDecide || report.decidedAt === null;

  // Who, when, where and for which project: four small labelled facts.
  const fact = (icon: Icon, label: string, value: ReactNode) => (
    <Box className='flex min-w-0 items-start gap-2.5'>
      <IconTile icon={icon} tone='neutral' size='sm' round />
      <Box className='min-w-0'>
        <Text className='text-[11px] font-medium uppercase tracking-wide text-tertiary'>
          {label}
        </Text>
        <Text className='truncate text-sm font-medium text-default'>
          {value}
        </Text>
      </Box>
    </Box>
  );

  const facts = (
    <Box className='flex flex-col gap-4'>
      <Box className='flex flex-wrap items-center justify-between gap-2'>
        <Box className='flex flex-wrap items-center gap-2'>
          <StatusPill look={view.look} size='sm' />
          {report.affectsStock && view.impact && (
            <DamageImpact look={view.impact} />
          )}
        </Box>
        <Button
          component={Link}
          to={stockProductPath(product.id)}
          variant='subtle'
          size='compact-sm'
          radius='xl'
          rightSection={<IconArrowRight size={14} aria-hidden />}
        >
          Produkti
        </Button>
      </Box>
      <Box className='grid grid-cols-2 gap-x-3 gap-y-3 rounded-2xl p-3 ring-1 ring-line'>
        {fact(IconUser, 'Raportoi', report.reportedBy.fullName)}
        {fact(
          IconCalendar,
          'Kur',
          formatDayLabel(report.createdAt, { time: true }),
        )}
        {fact(IconMapPin, 'Ku u gjet', DAMAGE_LOCATIONS[report.location].label)}
        {report.project
          ? fact(
              IconBriefcase,
              'Projekti',
              <Anchor
                component={Link}
                to={projectPath(report.project.id)}
                inherit
              >
                {report.project.title}
              </Anchor>,
            )
          : report.shipment
            ? fact(IconTruckDelivery, 'Dërgesa', report.shipment.name)
            : null}
      </Box>
    </Box>
  );

  const story = (
    <>
      {report.photos.length > 0 && (
        <DamageGallery key={report.id} report={report} />
      )}
      <Box className='flex gap-2.5 rounded-2xl border-l-4 border-l-warning-solid bg-warning-soft/60 px-3 py-3'>
        <IconQuote size={18} aria-hidden className='shrink-0 text-warning-fg' />
        <Text className='whitespace-pre-line break-words text-sm text-default'>
          {report.description}
        </Text>
      </Box>
      {view.canDecide && (
        <Box className='rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line'>
          <DamageDecisionPanel report={report} />
        </Box>
      )}
    </>
  );

  const record = (
    <>
      {!waiting && (
        <Section title={DAMAGE_TEXT.timeline}>
          <DamageTimeline report={report} />
        </Section>
      )}
      {view.canDelete && (
        <Box>
          <Button
            variant='subtle'
            color='danger'
            size='xs'
            leftSection={<IconTrash size={14} aria-hidden />}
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
        <Box className='flex min-w-0 flex-col gap-4'>
          {facts}
          {story}
        </Box>
        <Box className='flex min-w-0 flex-col gap-4'>{record}</Box>
      </Box>
    );
  }

  return (
    <Box className='flex flex-col gap-4 pb-[max(1rem,env(safe-area-inset-bottom))]'>
      {facts}
      {story}
      {record}
    </Box>
  );
};

export default DamageDetails;
