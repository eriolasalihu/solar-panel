import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { TONE_DOT_CLASSES, type Tone } from '@/config';

type KpiStripItem = {
  label: string;
  value: ReactNode;
  tone: Tone;
  /** Makes the cell a button (e.g. filter the table below). */
  onClick?: () => void;
  /** With onClick: this filter is on. */
  active?: boolean;
};

/**
 * The admin list's numbers in one bordered strip: a coloured dot and a
 * small label, the number under it. Two columns on a phone, four from
 * `sm` (Malli i dëmtuar, Fazat e Projektit).
 */
const KpiStrip = ({
  items,
  label = 'Përmbledhje',
}: {
  items: KpiStripItem[];
  label?: string;
}) => (
  <Box
    component='dl'
    aria-label={label}
    className='grid grid-cols-2 gap-px overflow-hidden rounded-card bg-line shadow-card ring-1 ring-transparent dark:ring-line sm:grid-cols-4'
  >
    {items.map((kpi) => {
      const body = (
        <>
          <Text
            component='dt'
            className='flex items-center gap-2 text-[13px] text-secondary'
          >
            <span
              aria-hidden
              className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT_CLASSES[kpi.tone]}`}
            />
            {kpi.label}
          </Text>
          <Text
            component='dd'
            className='mt-1 text-2xl font-semibold tabular-nums text-default'
          >
            {kpi.value}
          </Text>
        </>
      );
      return kpi.onClick ? (
        <Box
          key={kpi.label}
          component='button'
          type='button'
          onClick={kpi.onClick}
          aria-pressed={kpi.active}
          className={`px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
            kpi.active ? 'bg-primary-soft' : 'bg-surface'
          }`}
        >
          {body}
        </Box>
      ) : (
        <Box key={kpi.label} className='bg-surface px-4 py-3'>
          {body}
        </Box>
      );
    })}
  </Box>
);

export default KpiStrip;
