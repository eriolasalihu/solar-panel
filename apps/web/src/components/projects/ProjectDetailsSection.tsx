import { Anchor, Box, Button } from '@mantine/core';
import { IconPencil, IconPhone } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, DetailRows, Panel } from '@/components/common';
import { GRID_CONNECTION_LABELS, SITE_TYPE_LABELS } from '@/config';
import { fazatTabPath } from '@/features/fazat/routes';
import { useProjectActions } from '@/hooks';
import { formatDayLabel, formatKw, telHref } from '@/utils';

type Row = { label: string; value: ReactNode };

/** Drops the rows nobody filled in. */
const filled = (rows: (Row | false | null)[]) =>
  rows.filter((row): row is Row => Boolean(row));

const day = (date: string | null) => (date ? formatDayLabel(date) : null);

/**
 * "Klienti", "Sistemi", "Ekipi dhe afatet": label/value rows, stacked
 * in the profile's side column.
 */
const ProjectDetailsSection = () => {
  const { project: p, open } = useProjectActions();

  // Panel power is peak power: "52,8 kWp".
  const power =
    p.capacityKw != null && formatKw(p.capacityKw).replace(/W$/, 'Wp');

  const contact = p.contactPhone && (
    <Anchor
      href={telHref(p.contactPhone)}
      className='inline-flex items-center gap-1 text-sm font-semibold'
    >
      <IconPhone size={14} aria-hidden />
      {p.contactName ? `${p.contactName}, ${p.contactPhone}` : p.contactPhone}
    </Anchor>
  );

  return (
    <Panel
      title='Të dhënat'
      compact
      action={
        <Button
          size='sm'
          variant='default'
          leftSection={<IconPencil size={16} aria-hidden />}
          onClick={() => open({ kind: 'edit' })}
        >
          Ndrysho
        </Button>
      }
    >
      <Box className='flex flex-col gap-4'>
        <DetailRows
          size='sm'
          title='Klienti'
          empty='Nuk ka të dhëna.'
          rows={filled([
            { label: 'Emri', value: p.client.name },
            {
              label: 'Lloji',
              value: p.siteDescription ?? SITE_TYPE_LABELS[p.siteType],
            },
            Boolean(contact) && { label: 'Kontakti', value: contact },
            !contact &&
              p.contactName !== null && {
                label: 'Kontakti',
                value: p.contactName,
              },
            p.location !== null && { label: 'Adresa', value: p.location },
            p.roofDescription !== null && {
              label: 'Çatia',
              value: p.roofDescription,
            },
            p.monthlyConsumptionKwh !== null && {
              label: 'Konsumi',
              value: `${p.monthlyConsumptionKwh} kWh në muaj`,
            },
          ])}
        />
        <DetailRows
          size='sm'
          title='Sistemi'
          empty='Ende pa të dhëna për sistemin.'
          rows={filled([
            power !== false && { label: 'Fuqia', value: power },
            p.panels !== null && { label: 'Panelet', value: p.panels },
            p.inverter !== null && { label: 'Invertori', value: p.inverter },
            { label: 'Lidhja', value: GRID_CONNECTION_LABELS[p.connection] },
            p.batteryKwh !== null && {
              label: 'Bateria',
              value: `${p.batteryKwh} kWh`,
            },
          ])}
        />
        <DetailRows
          size='sm'
          title='Ekipi dhe afatet'
          rows={filled([
            {
              label: 'Drejtuesi i projektit',
              value: p.manager?.fullName ?? '–',
            },
            { label: 'Instalimi', value: p.installer ?? '–' },
            { label: 'Fillimi', value: day(p.startDate) ?? '–' },
            { label: 'Dorëzimi', value: day(p.endDate) ?? '–' },
            { label: 'Afati i fazës', value: day(p.stageDueAt) ?? '–' },
          ])}
        />
        {/* Who holds each phase, with its dates: the plan, tab Fazat. */}
        <Anchor
          component={Link}
          to={fazatTabPath(p.id)}
          className='self-start text-sm font-semibold'
        >
          Fazat dhe përgjegjësit →
        </Anchor>
      </Box>
      {p.notes && (
        <Card
          muted
          padding='sm'
          className='mt-3 whitespace-pre-line text-sm text-default'
        >
          {p.notes}
        </Card>
      )}
    </Panel>
  );
};

export default ProjectDetailsSection;
