import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { StatusPill } from '@/components/common';
import type { StatusLook } from '@/config/tones';
import { formatWeekdayDate } from '@/utils';
import type { PhaseMaterialState } from '../api/transporti';
import { usePhaseMaterial, useTransportiMe } from '../queries';
import { MATERIAL_LOOKS } from '../text';

const LOOKS: Record<PhaseMaterialState, StatusLook> = {
  NE_OBJEKT: MATERIAL_LOOKS.ON_SITE,
  NE_RRUGE: MATERIAL_LOOKS.ON_ROAD,
  PLANIFIKUAR: { ...MATERIAL_LOOKS.TODAY, label: 'Planifikuar' },
  KERKUAR: MATERIAL_LOOKS.ASKED,
  PA_KERKESE: { ...MATERIAL_LOOKS.TO_SEND, label: 'Pa kërkesë' },
};

/**
 * Terreni (blueprint §7): a field phase shows whether its material is on
 * site, on the road, planned, asked or not asked yet, and the date it is
 * needed by (two working days before the phase starts). Only phases that
 * use material, and only while Transporti is on.
 */
const PhaseMaterialCard = ({
  projectId,
  phaseCode,
}: {
  projectId: number;
  phaseCode: string;
}) => {
  const { me } = useTransportiMe();
  const query = usePhaseMaterial(projectId, me.enabled);
  const row = query.data?.find((p) => p.code === phaseCode);
  if (!me.enabled || !row) return null;
  return (
    <Box
      component='section'
      aria-label='Materiali i fazës'
      className='flex flex-col gap-2 rounded-2xl border border-line bg-surface px-5 py-4'
    >
      <Box className='flex flex-wrap items-center justify-between gap-2'>
        <Text className='text-base font-bold text-default'>
          Materiali i fazës
        </Text>
        <StatusPill look={LOOKS[row.state]} size='sm' />
      </Box>
      <Text
        className={`text-sm ${row.late ? 'font-semibold text-danger-fg' : 'text-default'}`}
      >
        {row.text}
        {row.neededBy && row.state !== 'NE_OBJEKT'
          ? ` · duhet në objekt deri ${formatWeekdayDate(row.neededBy)}`
          : ''}
      </Text>
      {row.requests.map((r) => (
        <Text key={r.number} className='text-xs text-secondary'>
          {r.number}
          {r.trip ? ` · ${r.trip}` : ''}: {r.what}
        </Text>
      ))}
      {me.can.view && (
        <Text
          component={Link}
          to={row.link}
          className='text-sm text-info-fg hover:underline'
        >
          Te Transporti i projektit
        </Text>
      )}
    </Box>
  );
};

export default PhaseMaterialCard;
