import { Box, Text } from '@mantine/core';
import type { FieldProjectSummary } from '@/interfaces';
import { cx } from '@/components/common/cx';
import WeatherStrip from './WeatherStrip';

/**
 * "Moti në terren" on the Terreni hub: one compact row per site with a
 * field plan (the 3 days as chips, the warnings folded into one line
 * that opens), all in one card. Hidden while no project has a plan.
 */
const FieldWeatherSection = ({
  projects,
  className,
}: {
  projects: FieldProjectSummary[];
  className?: string;
}) => {
  const planned = projects.filter((p) => p.hasPlan !== false);
  if (planned.length === 0) return null;
  return (
    <Box
      component='section'
      aria-label='Moti në terren'
      className={cx('rounded-2xl bg-surface px-4 ring-1 ring-line', className)}
    >
      <Text className='pt-3 text-xs font-semibold uppercase tracking-wider text-secondary'>
        Moti në terren
      </Text>
      <Box className='flex flex-col divide-y divide-line'>
        {planned.map((p) => (
          <WeatherStrip
            key={p.projectId}
            projectId={p.projectId}
            projectTitle={p.title}
            canSetLocation
            compact
          />
        ))}
      </Box>
    </Box>
  );
};

export default FieldWeatherSection;
