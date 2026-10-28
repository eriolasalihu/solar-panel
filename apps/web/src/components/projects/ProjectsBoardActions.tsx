import {
  ActionIcon,
  Box,
  Button,
  Indicator,
  Popover,
  Tooltip,
} from '@mantine/core';
import {
  IconFilter,
  IconInfoCircle,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectBoard } from '@/hooks';
import ProjectFilters from './ProjectFilters';
import ProjectFormModal from './ProjectFormModal';
import StatusLegend from './StatusLegend';

/**
 * The board's buttons, up in the page header beside the title (as in
 * DP-Admin): "Filtro" with how many filters are on (and a × beside it that
 * clears them all while any is on), the legend
 * ("Si lexohet tabela") and "Projekt i ri". The filters live in the URL,
 * so the board below shows what is picked here.
 */
const ProjectsBoardActions = () => {
  const board = useProjectBoard();
  const [filtering, setFiltering] = useState(false);
  const [creating, setCreating] = useState(false);

  return (
    <Box className='flex items-center gap-2'>
      <Indicator
        label={board.activeCount}
        size={18}
        offset={4}
        disabled={board.activeCount === 0}
        className='max-sm:flex-1'
      >
        <Button
          variant='default'
          leftSection={<IconFilter size={16} aria-hidden />}
          onClick={() => setFiltering(true)}
          className='max-sm:w-full'
          aria-label={
            board.activeCount
              ? `Filtro, ${board.activeCount} filtra aktivë`
              : 'Filtro'
          }
        >
          Filtro
        </Button>
      </Indicator>
      {board.activeCount > 0 && (
        <Tooltip label='Pastro filtrat'>
          <ActionIcon
            variant='default'
            size={36}
            radius='md'
            onClick={board.reset}
            aria-label='Pastro filtrat'
          >
            <IconX size={18} />
          </ActionIcon>
        </Tooltip>
      )}
      <Popover position='bottom-end' width={360} shadow='md' withArrow>
        <Popover.Target>
          <Tooltip label='Si lexohet tabela'>
            <ActionIcon
              variant='default'
              size={36}
              radius='md'
              aria-label='Si lexohet tabela'
            >
              <IconInfoCircle size={18} />
            </ActionIcon>
          </Tooltip>
        </Popover.Target>
        <Popover.Dropdown className='max-w-[calc(100vw-32px)]'>
          <StatusLegend />
        </Popover.Dropdown>
      </Popover>
      <Button
        leftSection={<IconPlus size={16} aria-hidden />}
        onClick={() => setCreating(true)}
        className='max-sm:flex-1'
      >
        {PROJECT_ACTIONS.newProject}
      </Button>

      <ProjectFilters
        board={board}
        opened={filtering}
        onClose={() => setFiltering(false)}
      />
      <ProjectFormModal opened={creating} onClose={() => setCreating(false)} />
    </Box>
  );
};

export default ProjectsBoardActions;
