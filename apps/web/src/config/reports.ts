import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  type Icon,
} from '@tabler/icons-react';
import type { ReportTone } from '@/interfaces';
import type { StatusLook, Tone } from './tones';

// The report's server speaks in its own four tones (ReportTone); the UI
// only knows Tones. Every list goes through these maps, so the mapping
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

export const REPORT_LOAD_ERROR = 'Raporti nuk u krijua. A po punon nestjs-api?';
