import { Box, Button, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card } from '@/components/common';
import { ENGINEER_BUTTON, WAITING_ACTION_LABELS } from '@/config';
import { WaitingAction, type IWaitingItem } from '@/interfaces';
import { engineerCalcPath, engineerProjectPath } from '@/routes/paths';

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
      ? engineerProjectPath(projectId)
      : null;

/**
 * "Pret nga ty": someone waits on the engineer. Who waits, what and for
 * which project, then the one button that does it. The warning edge is
 * the same colour as the "presin ty" count at the top.
 */
const WaitingCard = ({ item, onConfirm }: WaitingCardProps) => {
  const label = WAITING_ACTION_LABELS[item.action];
  const to = linkOf(item);
  // Several cards' buttons say the same word; the name says which task.
  const name = `${label}: ${item.title}`;
  return (
    <Card
      tone='warning'
      padding='none'
      className='flex flex-col gap-3 p-3 pl-4 sm:flex-row sm:items-center'
    >
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-medium text-secondary'>
          {item.from} pret
        </Text>
        <Text className='text-base font-semibold text-default first-letter:uppercase'>
          {item.title}
        </Text>
        <Text className='text-sm text-secondary'>{item.detail}</Text>
      </Box>
      {to ? (
        <Button
          component={Link}
          to={to}
          aria-label={name}
          {...BUTTON}
          {...ENGINEER_BUTTON.ink}
        >
          {label}
        </Button>
      ) : (
        <Button
          onClick={() => onConfirm(item)}
          aria-label={name}
          {...BUTTON}
          {...ENGINEER_BUTTON.ink}
        >
          {label}
        </Button>
      )}
    </Card>
  );
};

export default WaitingCard;
