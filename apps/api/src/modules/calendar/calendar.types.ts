// The shape of GET /calendar. The frontend's copy, with a comment on every
// field, is apps/web/src/interfaces/calendar.ts (ICalendarItem): keep the two
// in step.

import { CalendarCategory } from '@prisma/client';

/** Where an item comes from; only ENTRY rows belong to the calendar. */
export type CalendarSource =
  | 'ENTRY'
  | 'MEETING'
  | 'PROJECT_EVENT'
  | 'TASK'
  | 'STAGE_DUE'
  | 'INVOICE'
  | 'SHIPMENT'
  | 'FIELD';

export interface CalendarItem {
  key: string; // "entry-5", "meeting-12", "event-3"…
  source: CalendarSource;
  category: CalendarCategory;
  title: string;
  date: string; // yyyy-MM-dd
  endDate: string | null; // last day of a multi-day item; null = one day
  time: string | null; // "HH:mm"; null = all day
  endTime: string | null;
  detail: string | null;
  project: { id: number; title: string } | null;
  link: string | null;
  done: boolean;
  late: boolean;
  entry: { id: number; note: string | null; createdBy: string | null } | null;
}
