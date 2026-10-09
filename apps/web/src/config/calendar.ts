import {
  IconCalendarEvent,
  IconCash,
  IconFlag,
  IconListDetails,
  IconNotes,
  IconSolarPanel,
  IconTruck,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import type { CalendarCategory } from '@/interfaces';
import type { Tone } from './tones';

// The company calendar ("Takimet"): its colour groups, views and words.
// Every colour comes from a Tone, so dark mode follows the tokens.

/** A category's word, tone (dot, bar, chip) and icon. */
export const CALENDAR_CATEGORIES: Record<
  CalendarCategory,
  { label: string; tone: Tone; icon: Icon }
> = {
  MEETING: { label: 'Takime', tone: 'primary', icon: IconUsers },
  SITE: { label: 'Terren', tone: 'success', icon: IconSolarPanel },
  DEADLINE: { label: 'Afate', tone: 'warning', icon: IconFlag },
  MONEY: { label: 'Para', tone: 'accent', icon: IconCash },
  DELIVERY: { label: 'Mall', tone: 'info', icon: IconTruck },
  OTHER: { label: 'Të tjera', tone: 'neutral', icon: IconCalendarEvent },
};

/** The filter chips' and the form's order. */
export const CALENDAR_CATEGORY_ORDER: CalendarCategory[] = [
  'MEETING',
  'SITE',
  'DEADLINE',
  'MONEY',
  'DELIVERY',
  'OTHER',
];

/** The "Lloji" select in the entry form. */
export const CALENDAR_CATEGORY_OPTIONS = CALENDAR_CATEGORY_ORDER.map(
  (value) => ({ value, label: CALENDAR_CATEGORIES[value].label }),
);

export type CalendarView = 'month' | 'week' | 'list';

export const CALENDAR_VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Muaji' },
  { value: 'week', label: 'Java' },
  { value: 'list', label: 'Lista' },
];

/** Monday first, as the grid is laid out. */
export const CALENDAR_WEEKDAYS_SHORT = [
  'Hën',
  'Mar',
  'Mër',
  'Enj',
  'Pre',
  'Sht',
  'Die',
];

/** How many items a month cell lists before "+N të tjera". */
export const CALENDAR_CELL_ITEMS = 3;

export const CALENDAR_TEXT = {
  emptyDay: 'Asgjë këtë ditë.',
  emptyRange: 'Asgjë në këtë periudhë.',
  allDay: 'Gjithë ditën',
  late: 'Me vonesë',
  done: 'E kryer',
  loadError:
    'Kalendari nuk u ngarkua. Kontrolloni internetin dhe provoni sërish.',
} as const;

export type MeetingsTab = 'calendar' | 'notes';

export const MEETINGS_TABS: {
  value: MeetingsTab;
  label: string;
  icon: Icon;
  /** One sentence under the page title while the tab is open. */
  intro: string;
}[] = [
  {
    value: 'calendar',
    label: 'Kalendari',
    icon: IconListDetails,
    intro:
      'Kalendari i kompanisë: takimet, puna në terren, afatet, pagesat dhe malli që vjen — vetë nga aplikacioni.',
  },
  {
    value: 'notes',
    label: 'Shënimet e takimeve',
    icon: IconNotes,
    intro:
      'Pesë minuta shënime, një procesverbal i rregullt. Asgjë nuk ruhet pa e konfirmuar një person.',
  },
];
