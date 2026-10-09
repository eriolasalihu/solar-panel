// The calendar ("Takimet"): one list of dated things from across the app.
//
// GET    /calendar?from=yyyy-MM-dd&to=yyyy-MM-dd   → ICalendarItem[] (both days
//        included, at most 62 days; sorted by date, then time, all-day first)
// POST   /calendar/entries        CalendarEntryPayload → ICalendarItem
// PATCH  /calendar/entries/:id    Partial<CalendarEntryPayload> → ICalendarItem
// DELETE /calendar/entries/:id    → 204
//
// Only ENTRY items (added in the calendar) are stored by the calendar; the
// rest are read live from their own tables, so a change there shows here.

/** The five colour groups (+ other). */
export type CalendarCategory =
  | 'MEETING' // Takime: meetings, calls
  | 'SITE' // Terren: visits, installation, field work
  | 'DEADLINE' // Afate: task and stage deadlines, documents
  | 'MONEY' // Para: invoice due dates
  | 'DELIVERY' // Mall: shipments arriving, deliveries
  | 'OTHER';

/** Where an item comes from. */
export type CalendarSource =
  | 'ENTRY' // CalendarEntry, added in the calendar (the only editable one)
  | 'MEETING' // Meeting.heldAt
  | 'PROJECT_EVENT' // ProjectEvent (project plan / engineer agenda)
  | 'TASK' // Task.dueDate (open tasks; done ones shown as done)
  | 'STAGE_DUE' // Project.stageDueAt (open projects)
  | 'INVOICE' // Invoice.dueDate (not cancelled)
  | 'SHIPMENT' // Shipment.expectedAt (or receivedAt once arrived)
  | 'FIELD'; // FieldPhase plannedStart…plannedEnd

export interface ICalendarItem {
  /** Unique across sources: "entry-5", "meeting-12", "event-3", "task-9"… */
  key: string;
  source: CalendarSource;
  category: CalendarCategory;
  title: string;
  /** yyyy-MM-dd */
  date: string;
  /** Last day for items spanning days (field phases); null = one day. */
  endDate: string | null;
  /** "HH:mm"; null = all day. */
  time: string | null;
  endTime: string | null;
  /** One short line: "Shtëpi private, Gjilan · Rroni", "€6.200 · F-2026-031". */
  detail: string | null;
  project: { id: number; title: string } | null;
  /** Where it opens in the app: "/projects/12", "/stock?tab=shipments"… */
  link: string | null;
  /** Done / paid / arrived / held. */
  done: boolean;
  /** Needs attention: overdue task, unpaid invoice past due, late shipment. */
  late: boolean;
  /** Only for source ENTRY: its id, note and who added it. */
  entry: { id: number; note: string | null; createdBy: string | null } | null;
}

export interface CalendarEntryPayload {
  title: string;
  /** yyyy-MM-dd */
  date: string;
  /** "HH:mm" or null for all day. */
  time?: string | null;
  endTime?: string | null;
  category?: CalendarCategory;
  note?: string | null;
  projectId?: number | null;
}
