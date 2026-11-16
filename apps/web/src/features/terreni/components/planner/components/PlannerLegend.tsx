import { Box, Text } from '@mantine/core';
import { cx } from '@/components/common/cx';

interface LegendEntry {
  label: string;
  /** The word's colour. */
  ink: string;
  /** The swatch's size, shape and colour. */
  swatch: string;
}

interface PlannerLegendProps {
  /** Add "nuk aplikohet" (only when a phase is marked so). */
  showNotApplicable: boolean;
}

const ENTRIES: LegendEntry[] = [
  {
    label: 'plani',
    ink: 'text-pl-plan-ink',
    swatch:
      'h-3 w-5 rounded-[4px] border-[1.5px] border-pl-plan-line bg-pl-plan-bg',
  },
  {
    label: 'progresi real',
    ink: 'text-pl-fill',
    swatch: 'h-3 w-5 rounded-[4px] bg-pl-fill',
  },
  {
    label: 'e kryer',
    ink: 'text-pl-done-ink',
    swatch:
      'h-3 w-5 rounded-[4px] border-[1.5px] border-pl-done-line bg-pl-done',
  },
  {
    label: 'me vonesë',
    ink: 'text-pl-late-line',
    swatch:
      'h-3 w-5 rounded-[4px] border-[1.5px] border-pl-late-line bg-pl-late-bg',
  },
  {
    label: 'zgjatja pas planit',
    ink: 'text-pl-late-line',
    swatch:
      'tr-plan-ext h-3 w-5 rounded-r-[4px] border-y-[1.5px] border-r-[1.5px] border-pl-late-line',
  },
  {
    label: 'sot',
    ink: 'text-pl-now-ink',
    swatch: 'h-3.5 w-[2px] bg-pl-today',
  },
];

const NOT_APPLICABLE: LegendEntry = {
  label: 'nuk aplikohet',
  ink: 'text-tertiary',
  swatch:
    'h-3 w-5 rounded-[4px] border-[1.5px] border-dashed border-line-strong',
};

/** A swatch with its word in the same colour, for each kind of mark. */
const PlannerLegend = ({ showNotApplicable }: PlannerLegendProps) => {
  const entries = showNotApplicable ? [...ENTRIES, NOT_APPLICABLE] : ENTRIES;
  return (
    <Box className='mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px]'>
      {entries.map(({ label, ink, swatch }) => (
        <Text
          key={label}
          component='span'
          inherit
          className={cx('flex items-center gap-1.5 font-semibold', ink)}
        >
          <Box
            component='span'
            aria-hidden
            className={cx('inline-block shrink-0', swatch)}
          />
          {label}
        </Text>
      ))}
    </Box>
  );
};

export default PlannerLegend;
