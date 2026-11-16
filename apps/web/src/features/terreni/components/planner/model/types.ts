// The planner's types ("Afatet e fazave", Terreni, change U25).

import type { PhaseView } from '../../../shared/terreni-types';

/** A calendar day, 'yyyy-mm-dd'. "Today" comes from the server (Europe/Belgrade). */
export type IsoDay = string;

/** A phase's one state on the timeline, checked in the spec's order. */
export type PhaseState =
  | 'done_on_time'
  | 'done_late'
  | 'late_running'
  | 'late_not_started'
  | 'in_progress'
  | 'planned';

/** What the state needs to know about a phase. */
export interface PhaseDates {
  plannedStart: IsoDay;
  plannedEnd: IsoDay;
  /** The day it was marked "e kryer"; null while open. */
  actualEnd: IsoDay | null;
  /** Marked "e kryer" (also when no finish date was stored). */
  done: boolean;
  /** 0–1, from accepted field reports. */
  progress: number;
  /** At least one report, or work under way. */
  started: boolean;
}

/** A phase's state and how many calendar days it is past its plan. */
export interface PhaseTiming {
  state: PhaseState;
  delayDays: number;
}

/** A span of days, both ends included. */
export interface DayRange {
  start: IsoDay;
  end: IsoDay;
}

/** The chart's days, and the field window shown in the caption. */
export interface ChartRange extends DayRange {
  fieldStart: IsoDay;
  fieldEnd: IsoDay;
}

/** The dates a phase adds to the chart's range; null when not set. */
export interface PhaseSpan {
  plannedStart: IsoDay | null;
  plannedEnd: IsoDay | null;
  actualEnd: IsoDay | null;
}

export type HoverTone = 'ok' | 'late' | 'running' | 'planned';

/** The hover box's computed lines. */
export interface HoverLines {
  realEnd: string;
  realEndLate: boolean;
  duration: string;
  status: string;
  tone: HoverTone;
}

interface RowBase {
  phase: PhaseView;
}

/** A phase without planned dates: "pa afat" (or "nuk aplikohet"). */
export interface UndatedRow extends RowBase {
  kind: 'undated';
  notApplicable: boolean;
}

/** A phase marked "nuk aplikohet": a grey dashed track, no state. */
export interface NotApplicableRow extends RowBase {
  kind: 'not_applicable';
  dates: PhaseDates;
}

/** A phase on its plan, with a state and maybe a delay. */
export interface ScheduledRow extends RowBase, PhaseTiming {
  kind: 'scheduled';
  dates: PhaseDates;
}

/** One phase as the planner draws it. */
export type PlannerRow = UndatedRow | NotApplicableRow | ScheduledRow;

/** A week or month mark; the current one is drawn bold in the "now" colour. */
export interface Tick {
  day: IsoDay;
  current: boolean;
}

/** Today's line and its "Sot" label. */
export interface TodayMarker {
  /** The line's position, % of the range. */
  at: number;
  /** The label's left edge, px from the timeline's start. */
  labelLeft: number;
  label: string;
}

/** The header and grid of the timeline, laid out for its width. */
export interface TimelineLayout {
  /** Every Monday in the range. */
  mondays: Tick[];
  /** Month starts whose name has room on the header line. */
  monthLabels: Tick[];
  /** The 1st of each month after the range start (a line through the rows). */
  monthLines: IsoDay[];
  /** Null when today is outside the range. */
  todayMarker: TodayMarker | null;
}

/** The timeline everything is drawn against. */
export interface Timeline extends TimelineLayout {
  range: ChartRange;
  today: IsoDay;
  /** The timeline's width in px (0 until measured). */
  width: number;
  /** Where a day sits, % of the range. */
  pos: (day: IsoDay) => number;
}

/** Where a scheduled phase's bar, label and hover box sit. */
export interface BarLayout {
  /** The bar's start and end (plan end, or extension end), % of the range. */
  start: number;
  end: number;
  /** The whole bar's length, % of the range. */
  span: number;
  /** The extension's share of the bar, %, or null when the phase is on plan. */
  extensionShare: number | null;
  /** The real progress drawn inside the bar, 0–1. */
  fill: number;
  /** The text beside the bar; `before` when there is no room after it. */
  label: { text: string; before: boolean } | null;
  /** The hover box opens below the bar (top rows) and lines up with its end (right half). */
  tip: { below: boolean; alignEnd: boolean };
}
