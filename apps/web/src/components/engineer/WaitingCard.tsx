import { Box, Button, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { WAITING_ACTION_LABELS } from '@/config';
import { WaitingAction, type IWaitingItem } from '@/interfaces';
import { decisionPath } from '@/features/ofertat/routes';
import { engineerCalcPath, projectPath } from '@/routes/paths';

type WaitingCardProps = {
  item: IWaitingItem;
  /** "Konfirmo": opens the pickup confirmation. */
  onConfirm: (item: IWaitingItem) => void;
};

// Side by side and sharing the width on a phone (easy thumb targets),
// at their own width beside the words on a wide screen.
const BUTTON = {
  size: 'md',
  mih: 44,
  className: 'shrink-0 max-xl:flex-1',
} as const;

/** Where a card's button leads; null for the pickup (it opens a sheet). */
const linkOf = ({ action, projectId, offerId }: IWaitingItem) =>
  action === WaitingAction.DECIDE_OFFER && offerId
    ? decisionPath(offerId)
    : projectId === null
      ? null
      : action === WaitingAction.OPEN_OFFER
        ? engineerCalcPath(projectId)
        : action === WaitingAction.OPEN_PROJECT
          ? projectPath(projectId)
          : null;

/**
 * One step of the stock rule on the banner: a green tick when it is
 * behind us, the navy number when it is the one waiting. On a phone only
 * the waiting step keeps its words; the done ones are just their ticks.
 */
const Step = ({
  done = false,
  number,
  children,
}: {
  done?: boolean;
  number: number;
  children: ReactNode;
}) => (
  <Box
    component='li'
    aria-current={done ? undefined : 'step'}
    className='flex shrink-0 items-center gap-2.5'
  >
    <span
      aria-hidden
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-on-primary ${
        done ? 'bg-success-solid' : 'bg-navy ring-4 ring-primary/15'
      }`}
    >
      {done ? <IconCheck size={14} stroke={2.6} /> : number}
    </span>
    <span className={done ? 'max-sm:sr-only' : undefined}>{children}</span>
  </Box>
);

/** The line that joins two steps. */
const Joint = () => (
  <Box
    component='li'
    aria-hidden
    className='h-px min-w-4 bg-line-strong max-sm:flex-1 sm:w-6'
  />
);

/**
 * "Pret nga ti": someone waits on the person signed in. A banner in the
 * main colour's soft tint: who waits, what and for which project, where
 * it stands in the stock rule (reported, approved, yours to confirm),
 * then the project and the one button that does it.
 */
const WaitingCard = ({ item, onConfirm }: WaitingCardProps) => {
  const label = WAITING_ACTION_LABELS[item.action];
  const to = linkOf(item);
  // Several cards' buttons say the same word; the name says which task.
  const name = `${label}: ${item.title}`;
  const isPickup = item.action === WaitingAction.CONFIRM_PICKUP;
  return (
    <Box className='flex flex-col gap-4 rounded-card bg-primary-soft p-[18px] sm:p-7 xl:flex-row xl:items-center xl:gap-6'>
      <Box className='min-w-0 flex-1'>
        <Text className='text-label uppercase tracking-label text-secondary sm:text-sub sm:font-normal sm:normal-case sm:tracking-normal'>
          Pret nga ti · {item.from} pret
          {item.late && (
            <span className='ml-2 font-semibold text-danger-fg'>
              · ka kaluar afati
            </span>
          )}
        </Text>
        <Text className='mt-1 break-words text-title tracking-tightest text-default first-letter:uppercase sm:text-[24px] sm:font-extrabold sm:leading-tight'>
          {item.title}
        </Text>
        <Text className='mt-1 text-sub text-secondary sm:text-body'>
          {item.detail}
        </Text>
        {isPickup && (
          <Box
            component='ol'
            aria-label='Rregulli i stokut'
            className='mt-3.5 flex items-center gap-2.5 text-sub font-medium text-default sm:flex-wrap sm:gap-x-3 sm:gap-y-2'
          >
            <Step done number={1}>
              Kërkesa u raportua
            </Step>
            <Joint />
            <Step done number={2}>
              {item.from} e miratoi
            </Step>
            <Joint />
            <Step number={3}>Ti konfirmon shkarkimin</Step>
          </Box>
        )}
      </Box>
      <Box className='flex gap-2.5 xl:shrink-0'>
        {/* The project behind it, unless the main button already opens it. */}
        {item.action !== WaitingAction.OPEN_PROJECT &&
          item.projectId !== null && (
            <Button
              component={Link}
              to={projectPath(item.projectId)}
              variant='default'
              {...BUTTON}
            >
              Shiko projektin
            </Button>
          )}
        {to ? (
          <Button component={Link} to={to} aria-label={name} {...BUTTON}>
            {label}
          </Button>
        ) : (
          <Button
            onClick={() => onConfirm(item)}
            aria-label={name}
            leftSection={<IconCheck size={18} aria-hidden />}
            {...BUTTON}
          >
            {label}
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default WaitingCard;
