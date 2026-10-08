import {
  ActionIcon,
  Box,
  Group,
  Menu,
  Progress,
  Table,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconCircleCheck,
  IconDots,
  IconPencil,
  IconRotate,
  IconTrash,
} from '@tabler/icons-react';
import { PersonAvatar, TagPill } from '@/components/common';
import {
  DEPENDENCY_TYPE_TONES,
  DEPENDENCY_TYPE_LABELS,
  LONG_WAIT_DAYS,
} from '@/config';
import type { IDependency } from '@/interfaces';
import { formatDate, pluralize, timeAgo } from '@/utils';

export type WaitingRowActions = {
  onSelect: (item: IDependency) => void;
  onOpenDeal: (dealId: number) => void;
  onResolve: (item: IDependency, resolved: boolean) => void;
  onEdit: (item: IDependency) => void;
  onDelete: (item: IDependency) => void;
};

type WaitingRowProps = WaitingRowActions & {
  item: IDependency;
  selected: boolean;
  /** The longest wait in the list; the progress bars are relative to it. */
  maxDays: number;
};

const WaitingRow = ({
  item,
  selected,
  maxDays,
  onSelect,
  onOpenDeal,
  onResolve,
  onEdit,
  onDelete,
}: WaitingRowProps) => {
  const long = item.daysWaiting >= LONG_WAIT_DAYS;
  const project = item.project;

  return (
    <Table.Tr
      onClick={() => onSelect(item)}
      className={`cursor-pointer ${selected ? 'bg-primary-soft' : ''} ${item.resolvedAt ? 'opacity-60' : ''}`}
    >
      <Table.Td>
        <Text className='text-sm font-semibold text-default'>
          {item.waitingFor}
        </Text>
        {item.detail && (
          <Text className='text-xs text-secondary'>{item.detail}</Text>
        )}
      </Table.Td>
      <Table.Td>
        <TagPill
          label={DEPENDENCY_TYPE_LABELS[item.type]}
          tone={DEPENDENCY_TYPE_TONES[item.type]}
        />
      </Table.Td>
      <Table.Td>
        {project ? (
          <button
            type='button'
            className='text-sm text-default underline-offset-2 hover:underline'
            onClick={(e) => {
              e.stopPropagation();
              onOpenDeal(project.id);
            }}
          >
            {project.title}
          </button>
        ) : (
          <Text className='text-sm text-tertiary'>–</Text>
        )}
      </Table.Td>
      <Table.Td>
        <PersonAvatar person={item.owner} />
      </Table.Td>
      <Table.Td className='whitespace-nowrap text-sm text-secondary'>
        {formatDate(item.since, 'd MMM')}
      </Table.Td>
      <Table.Td>
        <Box className='flex w-36 items-center gap-2'>
          <Text
            className={`w-14 shrink-0 text-sm font-semibold ${long ? 'text-danger-fg' : 'text-default'}`}
          >
            {pluralize(item.daysWaiting, 'ditë', 'ditë')}
          </Text>
          <Progress
            className='flex-1'
            size='sm'
            radius='xl'
            color={long ? 'danger' : 'warning'}
            value={(item.daysWaiting / maxDays) * 100}
            aria-label={`${item.daysWaiting} ditë në pritje`}
          />
        </Box>
      </Table.Td>
      <Table.Td className='whitespace-nowrap text-sm text-secondary'>
        {item.lastFollowUpAt ? timeAgo(item.lastFollowUpAt) : 'Ende asnjë'}
      </Table.Td>
      <Table.Td onClick={(e) => e.stopPropagation()}>
        <Group gap={4} wrap='nowrap' justify='flex-end'>
          {item.resolvedAt ? (
            <Tooltip label='Rihap'>
              <ActionIcon
                variant='subtle'
                color='neutral'
                aria-label='Rihap'
                onClick={() => onResolve(item, false)}
              >
                <IconRotate size={16} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <Tooltip label='Zgjidhur, nuk pritet më'>
              <ActionIcon
                variant='subtle'
                color='success'
                aria-label='Shëno si të zgjidhur'
                onClick={() => onResolve(item, true)}
              >
                <IconCircleCheck size={18} />
              </ActionIcon>
            </Tooltip>
          )}
          <Menu position='bottom-end' withinPortal>
            <Menu.Target>
              <ActionIcon
                variant='subtle'
                color='neutral'
                aria-label={`Veprime për ${item.waitingFor}`}
              >
                <IconDots size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconPencil size={14} />}
                onClick={() => onEdit(item)}
              >
                Ndrysho
              </Menu.Item>
              <Menu.Item
                color='danger'
                leftSection={<IconTrash size={14} />}
                onClick={() => onDelete(item)}
              >
                Fshi
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
};

export default WaitingRow;
