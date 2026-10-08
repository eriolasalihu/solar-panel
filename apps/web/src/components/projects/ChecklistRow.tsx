import { ActionIcon, Box, Menu, Text, UnstyledButton } from '@mantine/core';
import { IconDots, IconSquareHalf, IconTrash } from '@tabler/icons-react';
import { CHECKLIST_STATE_LOOKS } from '@/config';
import { ChecklistState, type IChecklistItem } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type ChecklistRowProps = {
  item: IChecklistItem;
  onToggle: () => void;
  onPartial: () => void;
  onRemove: () => void;
};

/**
 * One checklist item: the whole row is a big checkbox. "…" holds
 * "Pjesërisht" (with a note) and removing the item.
 */
const ChecklistRow = ({
  item,
  onToggle,
  onPartial,
  onRemove,
}: ChecklistRowProps) => {
  const look = CHECKLIST_STATE_LOOKS[item.state];
  const done = item.state === ChecklistState.DONE;
  return (
    <Box component='li' className='flex items-stretch gap-1'>
      <UnstyledButton
        role='checkbox'
        aria-checked={
          done
            ? 'true'
            : item.state === ChecklistState.PARTIAL
              ? 'mixed'
              : 'false'
        }
        onClick={onToggle}
        className='flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <look.icon
          size={30}
          className={`shrink-0 ${look.className}`}
          aria-hidden
        />
        <Box className='min-w-0'>
          <Text
            className={`text-base ${done ? 'text-secondary line-through' : 'font-medium text-default'}`}
          >
            {item.label}
          </Text>
          {item.state === ChecklistState.PARTIAL && (
            <Text className='text-sm text-warning-fg'>
              {look.label}
              {item.note ? `: ${item.note}` : ''}
            </Text>
          )}
          {done && item.doneAt && (
            <Text className='text-sm text-secondary'>
              {formatDayLabel(item.doneAt)}
              {item.doneBy ? ` · ${item.doneBy.fullName}` : ''}
            </Text>
          )}
        </Box>
      </UnstyledButton>
      <Menu position='bottom-end' withinPortal>
        <Menu.Target>
          <ActionIcon
            size={44}
            variant='subtle'
            color='neutral'
            className='self-center'
            aria-label={`Më shumë për «${item.label}»`}
          >
            <IconDots size={20} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            className='min-h-[44px] text-base'
            leftSection={<IconSquareHalf size={20} aria-hidden />}
            onClick={onPartial}
          >
            Pjesërisht…
          </Menu.Item>
          <Menu.Item
            color='danger'
            className='min-h-[44px] text-base'
            leftSection={<IconTrash size={20} aria-hidden />}
            onClick={onRemove}
          >
            Hiq nga lista
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Box>
  );
};

export default ChecklistRow;
