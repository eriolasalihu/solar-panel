import { useMemo } from 'react';
import {
  type ChartRange,
  type IsoDay,
  positionOf,
  type Timeline,
  timelineLayout,
} from '@/features/terreni/components/planner/model';

/**
 * The timeline for a range, laid out for its measured width. Laid out again
 * only when the range, today or the width changes.
 */
export function useTimeline(
  range: ChartRange,
  today: IsoDay,
  width: number,
): Timeline {
  return useMemo(
    () => ({
      ...timelineLayout(range, today, width),
      range,
      today,
      width,
      pos: (day: IsoDay) => positionOf(day, range),
    }),
    [range, today, width],
  );
}
