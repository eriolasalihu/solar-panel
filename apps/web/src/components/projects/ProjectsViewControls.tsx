import { Box, Button, SegmentedControl } from '@mantine/core';
import { IconLayoutKanban, IconList, IconListCheck } from '@tabler/icons-react';
import { useProjectBoard, type BoardView } from '@/hooks';
import { ManagerAvatars } from '@/components/projects';

const VIEW_OPTIONS = [
  {
    value: 'board',
    label: (
      <Box className='flex items-center gap-1.5'>
        <IconLayoutKanban size={16} aria-hidden />
        Tabelë
      </Box>
    ),
  },
  {
    value: 'list',
    label: (
      <Box className='flex items-center gap-1.5'>
        <IconList size={16} aria-hidden />
        Listë
      </Box>
    ),
  },
];

/**
 * Beside the tabs of "Projektet": Tabelë/Listë, then who leads the
 * projects as a stack of round avatars (a tap shows only theirs). Both
 * live in the URL through the board's hook, so the board below follows.
 */
const ProjectsViewControls = () => {
  const board = useProjectBoard();
  return (
    <Box className='flex min-w-0 items-center gap-3.5'>
      <SegmentedControl
        aria-label='Pamja'
        data={VIEW_OPTIONS}
        value={board.view}
        onChange={(value) => board.setView(value as BoardView)}
      />
      {/* «Fazat e mia»: where I hold a phase or bring a need. */}
      {(board.options.mine > 0 || board.filters.mine) && (
        <Button
          size='xs'
          radius='xl'
          variant={board.filters.mine ? 'filled' : 'default'}
          aria-pressed={board.filters.mine}
          leftSection={<IconListCheck size={15} aria-hidden />}
          onClick={() => board.setMine(!board.filters.mine)}
        >
          Fazat e mia {board.options.mine}
        </Button>
      )}
      <ManagerAvatars
        options={board.options.manager}
        value={board.filters.manager}
        onChange={board.setManager}
      />
    </Box>
  );
};

export default ProjectsViewControls;
