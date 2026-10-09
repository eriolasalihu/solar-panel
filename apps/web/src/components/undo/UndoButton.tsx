import {
  ActionIcon,
  Box,
  Indicator,
  Popover,
  ScrollArea,
  Text,
  Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowBackUp } from '@tabler/icons-react';
import { useRefreshUndoOnChange, useUndoActions } from '@/api/queries';
import UndoList from './UndoList';

/**
 * The header's "Zhbëj", left of the bell and shaped like it. A dot (not a
 * count) says there is something to undo; the popover lists the latest
 * actions.
 */
const UndoButton = () => {
  const [opened, { toggle, close }] = useDisclosure(false);
  const { data } = useUndoActions();
  useRefreshUndoOnChange();

  const canUndo = (data ?? []).some((a) => a.undoable && a.undoneAt === null);
  const label = canUndo ? 'Zhbëj, ka veprime për t’u zhbërë' : 'Zhbëj';

  return (
    <Popover
      opened={opened}
      onChange={(next) => !next && close()}
      position='bottom-end'
      width='min(360px, calc(100vw - 32px))'
      shadow='md'
      radius='md'
      withinPortal
    >
      <Popover.Target>
        <Indicator size={10} color='brand' offset={10} disabled={!canUndo}>
          <Tooltip label='Zhbëj' disabled={opened}>
            <ActionIcon
              variant='subtle'
              color='dark'
              size={48}
              radius='xl'
              onClick={toggle}
              aria-label={label}
              aria-expanded={opened}
            >
              <IconArrowBackUp size={28} />
            </ActionIcon>
          </Tooltip>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown className='p-0'>
        <Box className='border-b border-line px-4 py-3'>
          <Text className='text-base font-semibold text-default'>
            Zhbëj një veprim
          </Text>
          <Text className='mt-1 text-xs text-secondary'>
            Kthen të dhënat siç ishin para veprimit. Nëse dikush tjetër i ka
            ndryshuar ndërkohë, zhbërja nuk lejohet.
          </Text>
        </Box>
        <ScrollArea.Autosize mah='min(420px, 60vh)' type='auto'>
          <Box className='p-2'>{opened && <UndoList />}</Box>
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  );
};

export default UndoButton;
