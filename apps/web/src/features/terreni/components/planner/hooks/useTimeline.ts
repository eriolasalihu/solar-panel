import { useMemo } from 'react';
import { timelineLayout } from '../model/plannerLayout';
import { positionOf } from '../model/plannerModel';
import type { ChartRange, IsoDay, Timeline } from '../model/types';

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
