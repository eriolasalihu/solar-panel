import { ActionIcon, Box, Menu, Text, UnstyledButton } from '@mantine/core';
import {
  IconDots,
  IconMapPin,
  IconPackage,
  IconSquareHalf,
  IconTrash,
} from '@tabler/icons-react';
import { CHECKLIST_STATE_LOOKS } from '@/config';
import { ChecklistState, type IChecklistItem } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type ChecklistRowProps = {
  item: IChecklistItem;
  onToggle: () => void;
  onPartial: () => void;
  onRemove: () => void;
};

/** Stage 3 Materiali's steps follow the stock (requests, shipments). */
const isStockStep = (code: string | null) => code?.startsWith('3.') ?? false;

/**
 * One step of a stage (or a line the team added): the whole row is a
 * checkbox. A step shows its number, what it covers and who does it
 * ("3.2 Porosia nga Kina · Edon / Vigan"). "…" holds "Pjesërisht" (with a
 * note) and removing it. A step that the field work or the stock ticks
 * says so ("Shënohet vetë nga Terreni faza 6 · …").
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
        className='flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <look.icon
          size={22}
          className={`shrink-0 ${look.className}`}
          aria-hidden
        />
        <Box className='min-w-0'>
          <Text
            className={`text-sm ${done ? 'text-secondary line-through' : 'font-medium text-default'}`}
          >
            {item.code && (
              <span className='mr-1.5 font-semibold tabular-nums text-secondary'>
                {item.code}
              </span>
            )}
            {item.label}
          </Text>
          {(item.description || item.owner) && !done && (
            <Text className='text-xs text-secondary'>
              {item.description}
              {item.owner && (
                <span className='font-medium text-primary-fg'>
                  {item.description ? ' · ' : ''}
                  {item.owner}
                </span>
              )}
            </Text>
          )}
          {item.state === ChecklistState.PARTIAL && (
            <Text className='text-xs text-warning-fg'>
              {look.label}
              {item.note ? `: ${item.note}` : ''}
            </Text>
          )}
          {!done && isStockStep(item.code) && (
            <Text className='flex items-center gap-1 text-xs text-tertiary'>
              <IconPackage size={12} aria-hidden className='shrink-0' />
              Shënohet vetë nga Stoku
            </Text>
          )}
          {item.fieldSource && (
            <Text className='flex items-center gap-1 text-xs text-tertiary'>
              <IconMapPin size={12} aria-hidden className='shrink-0' />
              {done
                ? item.fieldSource
                : `Shënohet vetë nga ${item.fieldSource}`}
            </Text>
          )}
          {done && item.doneAt && (
            <Text className='text-xs text-secondary'>
              {formatDayLabel(item.doneAt)}
              {item.doneBy ? ` · ${item.doneBy.fullName}` : ''}
            </Text>
          )}
        </Box>
      </UnstyledButton>
      <Menu position='bottom-end' withinPortal>
        <Menu.Target>
          <ActionIcon
            size={32}
            variant='subtle'
            color='neutral'
            className='self-center'
            aria-label={`Më shumë për «${item.label}»`}
          >
            <IconDots size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            className='text-sm'
            leftSection={<IconSquareHalf size={16} aria-hidden />}
            onClick={onPartial}
          >
            Pjesërisht…
          </Menu.Item>
          <Menu.Item
            color='danger'
            className='text-sm'
            leftSection={<IconTrash size={16} aria-hidden />}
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
