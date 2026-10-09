import type { Icon } from '@tabler/icons-react';
import { CALENDAR_CATEGORIES, type Tone } from '@/config';
import {
  AgendaKind,
  type CalendarCategory,
  type IAgendaItem,
} from '@/interfaces';

// An agenda row's type chip, in the company calendar's colours, so a visit
// is the same green on "Sot" as in "Takimet".
//
// The API flattens CALL, DOCUMENTS, INSTALL… into AgendaKind.WORK and
// says the real kind only as the title's first word ("Thirrje – Klienti A",
// see EVENT_KIND_WORD in the API). Until IAgendaItem carries the kind, the
// word is read back from the title; an unknown word falls back to `kind`.

/** The API's first word → the calendar category of that event kind (EVENT_CATEGORY). */
const WORD_CATEGORY = new Map<string, CalendarCategory>(
  Object.entries({
    Vizitë: 'SITE',
    Instalim: 'SITE',
    Dorëzim: 'DELIVERY',
    Ofertë: 'MEETING',
    Thirrje: 'MEETING',
    Takim: 'MEETING',
    Dokumente: 'DEADLINE',
    Afati: 'DEADLINE',
    Punë: 'OTHER',
  } satisfies Record<string, CalendarCategory>),
);

const KIND_FALLBACK: Record<
  AgendaKind,
  { word: string; category: CalendarCategory }
> = {
  [AgendaKind.VISIT]: { word: 'Vizitë', category: 'SITE' },
  [AgendaKind.WORK]: { word: 'Punë', category: 'OTHER' },
  [AgendaKind.OFFER]: { word: 'Ofertë', category: 'MEETING' },
  [AgendaKind.DEADLINE]: { word: 'Afati', category: 'DEADLINE' },
};

const SEPARATOR = ' – ';

export type AgendaLook = {
  /** The chip's word: "Vizitë", "Thirrje", "Afati"… */
  label: string;
  tone: Tone;
  icon: Icon;
  /** The title without the word: the project. */
  title: string;
};

export const agendaLook = (item: IAgendaItem): AgendaLook => {
  const cut = item.title.indexOf(SEPARATOR);
  const word = cut > 0 ? item.title.slice(0, cut) : '';
  const known = WORD_CATEGORY.get(word);
  const fallback = KIND_FALLBACK[item.kind];
  const look = CALENDAR_CATEGORIES[known ?? fallback.category];
  return {
    label: known ? word : fallback.word,
    tone: look.tone,
    icon: look.icon,
    title: known ? item.title.slice(cut + SEPARATOR.length) : item.title,
  };
};

/**
 * A real ProjectEvent (it can be marked done); a stage due today comes with
 * the project's id negated and is closed by moving the phase instead.
 */
export const isAgendaEvent = (item: IAgendaItem) =>
  item.id > 0 && item.kind !== AgendaKind.DEADLINE;
