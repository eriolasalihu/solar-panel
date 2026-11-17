// "Afatet e fazave": the field phases on a timeline (Terreni, change U25).
// The plan stays where it was planned; a delay is drawn after it as a
// striped extension. Mantine components (Box, Text, UnstyledButton, Tooltip)
// styled with the theme's Tailwind tokens; no chart library.
//
//   model/       states, dates, texts and layout: plain functions, unit-tested
//   hooks/       rows and range, the measured timeline, the open hover box
//   components/  caption, chart (header, grid, rows, bars, hover box), legend

import { Box, Text } from '@mantine/core';
import {
  PlannerCaption,
  PlannerChart,
  PlannerLegend,
} from '@/features/terreni/components/planner/components';
import {
  type PlannerInput,
  usePlannerRows,
} from '@/features/terreni/components/planner/hooks';
import { isNotApplicable } from '@/features/terreni/components/planner/model';

export type PhasePlannerProps = PlannerInput;

const PhasePlanner = (props: PhasePlannerProps) => {
  const { rows, range } = usePlannerRows(props);

  if (!range) {
    return (
      <Text className='mt-4 text-sm text-pl-muted'>
        Afatet e fazave në terren nuk janë caktuar ende.
      </Text>
    );
  }

  return (
    <Box className='mt-6'>
      <PlannerCaption range={range} />
      <PlannerChart rows={rows} range={range} today={props.today} />
      <PlannerLegend showNotApplicable={rows.some(isNotApplicable)} />
    </Box>
  );
};

export default PhasePlanner;
