import {
  IconAlertTriangle,
  IconBriefcase,
  IconCash,
  IconChartBar,
  IconCircleCheck,
  IconClock,
  IconFileText,
  IconHandStop,
  IconHome,
  IconInfoCircle,
  IconPackages,
  IconSignature,
  IconUserPlus,
  type Icon,
} from '@tabler/icons-react';
import type { ReportTone } from '@/interfaces';
import type { StatusLook, Tone } from './tones';

// The report's server speaks in its own four tones (ReportTone); the UI
// only knows Tones. Every tab goes through these maps, so the mapping
// lives in one place.
export const REPORT_TONE: Record<ReportTone, Tone> = {
  ok: 'success',
  warn: 'warning',
  bad: 'danger',
  mute: 'neutral',
};

const REPORT_TONE_ICON: Record<ReportTone, Icon> = {
  ok: IconCircleCheck,
  warn: IconClock,
  bad: IconAlertTriangle,
  mute: IconInfoCircle,
};

/** A server label + ReportTone as a StatusPill look ("12 ditë", orange). */
export const reportLook = (label: string, tone: ReportTone): StatusLook => ({
  label,
  tone: REPORT_TONE[tone],
  icon: REPORT_TONE_ICON[tone],
});

export type ReportTab =
  'overview' | 'sales' | 'projects' | 'money' | 'stock' | 'blockers';

export const REPORT_TABS: { value: ReportTab; label: string; icon: Icon }[] = [
  { value: 'overview', label: 'Përmbledhja', icon: IconHome },
  { value: 'sales', label: 'Shitja', icon: IconUserPlus },
  { value: 'projects', label: 'Projektet', icon: IconBriefcase },
  { value: 'money', label: 'Paratë', icon: IconCash },
  { value: 'stock', label: 'Stoku', icon: IconPackages },
  { value: 'blockers', label: 'Çka po na ndal', icon: IconHandStop },
];

/** Each overview KPI's icon and the tab that explains it (by IReportKpi.key). */
export const REPORT_KPIS: Record<string, { icon: Icon; tab: ReportTab }> = {
  leads: { icon: IconUserPlus, tab: 'sales' },
  offers: { icon: IconFileText, tab: 'sales' },
  contracts: { icon: IconSignature, tab: 'sales' },
  activeProjects: { icon: IconBriefcase, tab: 'projects' },
  collected: { icon: IconCash, tab: 'money' },
  stock: { icon: IconPackages, tab: 'stock' },
};

/** For a KPI key the server adds later. */
export const REPORT_KPI_FALLBACK: { icon: Icon; tab: ReportTab } = {
  icon: IconChartBar,
  tab: 'overview',
};

/** How many rows the overview shows of the longer lists. */
export const REPORT_PREVIEW = { waits: 4, projects: 5 } as const;

export const REPORT_LOAD_ERROR = 'Raporti nuk u krijua. A po punon nestjs-api?';
