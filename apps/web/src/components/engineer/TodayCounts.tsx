import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBriefcase,
  IconHandStop,
  type Icon,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { TONE_TEXT_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common/cx';
import { ROUTE_PATHS, engineerProjectsPath } from '@/routes/paths';

type TodayCountsProps = {
  active: number;
  late: number;
  waiting: number;
  /** The id of "Pret nga ty", which the third tile jumps to. */
  waitingId: string;
};

/** The label with its icon; the icon takes the tile's tone. */
const Label = ({
  icon: LabelIcon,
  tone,
  text,
}: {
  icon: Icon;
  tone: Tone;
  text: string;
}) => (
  <span className='flex min-w-0 items-center gap-1'>
    <LabelIcon
      size={18}
      aria-hidden
      className={cx('shrink-0', TONE_TEXT_CLASSES[tone])}
    />
    <span className='min-w-0 truncate'>{text}</span>
  </span>
);

/**
 * The three numbers atop "Sot". Colour only says "act": a late project is
 * red, someone waiting is amber, and a zero (or the plain count of active
 * projects) stays grey — so a calm day looks calm.
 */
const TodayCounts = ({
  active,
  late,
  waiting,
  waitingId,
}: TodayCountsProps) => {
  const tiles: {
    value: number;
    label: string;
    icon: Icon;
    /** The tone when the number asks for action; null = always neutral. */
    alert: Tone | null;
    to: string;
  }[] = [
    {
      value: active,
      label: 'aktive',
      icon: IconBriefcase,
      alert: null,
      to: ROUTE_PATHS.ENGINEER_PROJECTS,
    },
    {
      value: late,
      label: 'vonohet',
      icon: IconAlertTriangle,
      alert: 'danger',
      to: engineerProjectsPath('late'),
    },
    {
      value: waiting,
      label: 'presin ty',
      icon: IconHandStop,
      alert: 'warning',
      to: `#${waitingId}`,
    },
  ];
  return (
    <Box className='grid grid-cols-3 gap-2 sm:gap-3'>
      {tiles.map(({ value, label, icon, alert, to }) => {
        const tone: Tone = alert && value > 0 ? alert : 'neutral';
        return (
          <StatCard
            key={label}
            layout='compact'
            value={value}
            label={<Label icon={icon} tone={tone} text={label} />}
            to={to}
            tone={tone}
            // A zero is written grey too: nothing to do there.
            colorValue={tone !== 'neutral' || value === 0}
          />
        );
      })}
    </Box>
  );
};

export default TodayCounts;
