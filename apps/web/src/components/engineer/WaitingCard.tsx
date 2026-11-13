import { Box, Button, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { WAITING_ACTION_LABELS } from '@/config';
import { WaitingAction, type IWaitingItem } from '@/interfaces';
import { engineerCalcPath, projectPath } from '@/routes/paths';

type WaitingCardProps = {
  item: IWaitingItem;
  /** "Konfirmo": opens the pickup confirmation. */
  onConfirm: (item: IWaitingItem) => void;
};

// Full width under the words on a phone (an easy thumb target), beside
// them from `sm` up.
const BUTTON = {
  size: 'md',
  mih: 44,
  className: 'w-full shrink-0 sm:w-auto',
} as const;

/** Where a card's button leads; null for the pickup (it opens a sheet). */
const linkOf = ({ action, projectId }: IWaitingItem) =>
  action === WaitingAction.OPEN_OFFER
    ? engineerCalcPath(projectId)
    : action === WaitingAction.OPEN_PROJECT
      ? projectPath(projectId)
      : null;

/**
 * "Pret nga ti": someone waits on the person signed in. Who waits, what
 * and for which project, then the one button that does it, on a banner in
 * the main colour's soft tint.
 */
const WaitingCard = ({ item, onConfirm }: WaitingCardProps) => {
  const label = WAITING_ACTION_LABELS[item.action];
  const to = linkOf(item);
  // Several cards' buttons say the same word; the name says which task.
  const name = `${label}: ${item.title}`;
  return (
    <Box className='flex h-full flex-col gap-4 rounded-tile bg-primary-soft p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-[18px]'>
      <Box className='min-w-0 flex-1'>
        <Text className='text-sub text-secondary'>{item.from} pret</Text>
        <Text className='mt-0.5 text-title text-default first-letter:uppercase'>
          {item.title}
        </Text>
        <Text className='mt-0.5 text-sub text-secondary'>{item.detail}</Text>
      </Box>
      {to ? (
        <Button component={Link} to={to} aria-label={name} {...BUTTON}>
          {label}
        </Button>
      ) : (
        <Button onClick={() => onConfirm(item)} aria-label={name} {...BUTTON}>
          {label}
        </Button>
      )}
    </Box>
  );
};

export default WaitingCard;
