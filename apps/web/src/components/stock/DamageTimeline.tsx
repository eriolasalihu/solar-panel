import { Text } from '@mantine/core';
import { IconAlertOctagon, IconClock } from '@tabler/icons-react';
import { HistoryTimeline, type HistoryItem } from '@/components/common';
import { DAMAGE_LOCATIONS, DAMAGE_TEXT } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';

/**
 * A damage report's history on the shared timeline: reported → decided,
 * or a hollow "Pret vendimin" step while it waits. Newest first, like
 * every history in the app.
 */
const DamageTimeline = ({ report }: { report: IDamageReport }) => {
  const { look, waiting } = useDamageReportView(report);
  const reported: HistoryItem = {
    key: 'reported',
    date: report.createdAt,
    icon: IconAlertOctagon,
    tone: 'warning',
    title: 'U raportua',
    amount: formatQuantity(report.quantity, report.product.unit),
    subtitle: `${DAMAGE_LOCATIONS[report.location].phrase} · ${report.reportedBy.fullName}`,
    dateLabel: formatDayLabel(report.createdAt, { time: true }),
  };
  const next: HistoryItem = waiting
    ? {
        key: 'waiting',
        date: report.createdAt,
        icon: IconClock,
        pending: true,
        title: DAMAGE_TEXT.waitingStep,
        dateLabel: null,
      }
    : {
        key: 'decided',
        date: report.decidedAt ?? report.createdAt,
        icon: look.icon,
        tone: look.tone,
        title: look.label,
        subtitle: report.decidedBy?.fullName,
        dateLabel: report.decidedAt
          ? formatDayLabel(report.decidedAt, { time: true })
          : null,
        extra: report.decisionNote ? (
          <Text className='whitespace-pre-line break-words text-xs text-default'>
            “{report.decisionNote}”
          </Text>
        ) : undefined,
      };
  return <HistoryTimeline items={[next, reported]} byMonth={false} compact />;
};

export default DamageTimeline;
