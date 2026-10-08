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

const BUTTON = { size: 'md', mih: 44, className: 'shrink-0' } as const;

/** Where a card's button leads; null for the pickup (it opens a sheet). */
const linkOf = ({ action, projectId }: IWaitingItem) =>
  action === WaitingAction.OPEN_OFFER
    ? engineerCalcPath(projectId)
    : action === WaitingAction.OPEN_PROJECT
      ? engineerProjectPath(projectId)
      : null;

/**
 * "Pret nga ty": someone waits on the engineer. The words on the left,
 * the one button that does it on the right (under them when narrow).
 */
const WaitingCard = ({ item, onConfirm }: WaitingCardProps) => {
  const label = WAITING_ACTION_LABELS[item.action];
  const to = linkOf(item);
  return (
    <Card
      tone='accent'
      padding='none'
      className='flex flex-wrap items-center justify-between gap-3 py-3 pl-4 pr-3'
    >
      <Box className='min-w-[11rem] flex-1'>
        <Text className='text-base font-semibold text-default'>
          {item.title}
        </Text>
        <Text className='text-base text-secondary'>{item.detail}</Text>
      </Box>
      {to ? (
        <Button component={Link} to={to} {...BUTTON} {...ENGINEER_BUTTON.ink}>
          {label}
        </Button>
      ) : (
        <Button
          onClick={() => onConfirm(item)}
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
