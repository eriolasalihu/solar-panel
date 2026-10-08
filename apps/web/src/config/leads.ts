import {
  IconCircleCheck,
  IconCircleX,
  IconPhoneCall,
  IconSparkles,
  IconStar,
} from '@tabler/icons-react';
import { LeadSource, LeadStatus, type ListFilter } from '@/interfaces';
import type { StatusLook } from './tones';

/** Each lead status in pipeline order, with how its chip reads. */
export const LEAD_STATUSES: ({ status: LeadStatus } & StatusLook)[] = [
  { status: LeadStatus.NEW, label: 'I ri', tone: 'info', icon: IconSparkles },
  {
    status: LeadStatus.CONTACTED,
    label: 'I kontaktuar',
    tone: 'primary',
    icon: IconPhoneCall,
  },
  {
    status: LeadStatus.QUALIFIED,
    label: 'I kualifikuar',
    tone: 'accent',
    icon: IconStar,
  },
  {
    status: LeadStatus.CONVERTED,
    label: 'I konvertuar',
    tone: 'success',
    icon: IconCircleCheck,
  },
  {
    status: LeadStatus.LOST,
    label: 'I humbur',
    tone: 'neutral',
    icon: IconCircleX,
  },
];

export const LEAD_STATUS_BY_STATUS = Object.fromEntries(
  LEAD_STATUSES.map((s) => [s.status, s]),
) as Record<LeadStatus, (typeof LEAD_STATUSES)[number]>;

/** The pills above the leads table: all, then each status. */
export const LEAD_FILTERS: { value: ListFilter<LeadStatus>; label: string }[] =
  [
    { value: 'ALL', label: 'Të gjithë' },
    ...LEAD_STATUSES.map((s) => ({ value: s.status, label: s.label })),
  ];

/** Leads that still need someone to follow up. */
export const OPEN_LEAD_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.QUALIFIED,
];

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  [LeadSource.WEBSITE]: 'Uebfaqja',
  [LeadSource.REFERRAL]: 'Rekomandim',
  [LeadSource.SOCIAL_MEDIA]: 'Rrjetet sociale',
  [LeadSource.PHONE]: 'Telefonatë',
  [LeadSource.WALK_IN]: 'Erdhi në zyrë',
  [LeadSource.EVENT]: 'Event / panair',
  [LeadSource.OTHER]: 'Tjetër',
};

export const LEAD_SOURCE_OPTIONS = Object.values(LeadSource).map((value) => ({
  value,
  label: LEAD_SOURCE_LABELS[value],
}));
