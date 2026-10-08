import { Box, RingProgress, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleDashed,
  IconInfoCircle,
} from '@tabler/icons-react';
import { useId } from 'react';
import { Card, SectionHeader } from '@/components/common';
import { TONE_TEXT_CLASSES, toneToMantine, type StatusLook } from '@/config';

type HealthMetric = {
  label: string;
  /** How many records have the thing being measured. */
  count: number;
  total: number;
};

// Status colours are reserved for state and always come with an icon + word.
const healthLook = (percent: number | null): StatusLook => {
  if (percent === null) {
    return {
      label: 'Ende pa të dhëna',
      tone: 'neutral',
      icon: IconCircleDashed,
    };
  }
  if (percent >= 80) {
    return { label: 'Mirë', tone: 'success', icon: IconCircleCheck };
  }
  if (percent >= 50) {
    return { label: 'Mesatare', tone: 'warning', icon: IconInfoCircle };
  }
  return { label: 'Kërkon punë', tone: 'danger', icon: IconAlertTriangle };
};

// How complete the records are, so gaps (no email, no contact person) stand out.
const DataHealthCard = ({ metrics }: { metrics: HealthMetric[] }) => {
  const headingId = useId();
  return (
    <Card component='section' aria-labelledby={headingId} className='h-full'>
      <SectionHeader
        id={headingId}
        title='Plotësia e të dhënave'
        order={3}
        size='sm'
      />
      <Box className='mt-4 flex flex-col gap-4'>
        {metrics.map((m) => {
          const percent = m.total
            ? Math.round((m.count / m.total) * 100)
            : null;
          const look = healthLook(percent);
          return (
            <Box key={m.label} className='flex items-center gap-3'>
              <RingProgress
                size={56}
                thickness={5}
                roundCaps
                sections={[
                  { value: percent ?? 0, color: toneToMantine(look.tone) },
                ]}
                label={
                  <Text className='text-center text-[11px] font-semibold text-default'>
                    {percent === null ? '—' : `${percent}%`}
                  </Text>
                }
              />
              <Box className='min-w-0'>
                <Text className='text-sm text-default'>{m.label}</Text>
                <Text
                  className={`flex items-center gap-1 text-xs ${TONE_TEXT_CLASSES[look.tone]}`}
                >
                  <look.icon size={14} aria-hidden />
                  {look.label}
                  {m.total > 0 && (
                    <span className='text-secondary'>
                      · {m.count} nga {m.total}
                    </span>
                  )}
                </Text>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
};

export default DataHealthCard;
