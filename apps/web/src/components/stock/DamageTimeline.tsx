import { Box, Text } from '@mantine/core';
import { DAMAGE_LOCATIONS, DAMAGE_TEXT, TONE_DOT_CLASSES } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';

type Step = {
  key: string;
  title: string;
  /** Who and when, or null while it hasn't happened. */
  meta: string | null;
  note?: string | null;
  /** A solid dot in this class; none = hollow (still to come). */
  dot?: string;
};

/** Reported → decided (or "Pret vendimin" while it waits), as a timeline. */
const DamageTimeline = ({ report }: { report: IDamageReport }) => {
  const { look, waiting } = useDamageReportView(report);
  const steps: Step[] = [
    {
      key: 'reported',
      title: `U raportua: ${formatQuantity(report.quantity, report.product.unit)}, ${DAMAGE_LOCATIONS[report.location].phrase}`,
      meta: `${report.reportedBy.fullName} · ${formatDayLabel(report.createdAt, { time: true })}`,
      dot: TONE_DOT_CLASSES.neutral,
    },
    waiting
      ? { key: 'waiting', title: DAMAGE_TEXT.waitingStep, meta: null }
      : {
          key: 'decided',
          title: look.label,
          meta: [
            report.decidedBy?.fullName,
            report.decidedAt &&
              formatDayLabel(report.decidedAt, { time: true }),
          ]
            .filter(Boolean)
            .join(' · '),
          note: report.decisionNote,
          dot: TONE_DOT_CLASSES[look.tone],
        },
  ];

  return (
    <Box component='ol' className='flex flex-col'>
      {steps.map((step, i) => (
        <Box component='li' key={step.key} className='flex gap-3'>
          <Box className='flex flex-col items-center'>
            <span
              aria-hidden
              className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
                step.dot ?? 'border-2 border-line-strong bg-surface'
              }`}
            />
            {i < steps.length - 1 && (
              <span aria-hidden className='w-px flex-1 bg-line' />
            )}
          </Box>
          <Box className='min-w-0 pb-4'>
            <Text className='text-sm font-medium text-default'>
              {step.title}
            </Text>
            {step.meta && (
              <Text className='text-[13px] text-secondary'>{step.meta}</Text>
            )}
            {step.note && (
              <Text className='mt-1 whitespace-pre-line break-words text-sm text-default'>
                “{step.note}”
              </Text>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default DamageTimeline;
