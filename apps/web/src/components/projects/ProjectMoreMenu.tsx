import { ActionIcon, Menu } from '@mantine/core';
import {
  IconArrowBackUp,
  IconDots,
  IconFlag,
  IconRotate,
  IconTrash,
} from '@tabler/icons-react';
import { useUpdateProject } from '@/api/queries';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { DealOutcome } from '@/interfaces';

/**
 * The rarely used actions, out of the way: back one stage, mark the
 * project lost (or reopen it), delete it.
 */
const ProjectMoreMenu = () => {
  const { project, open } = useProjectActions();
  const move = useProjectStageMove(project);
  const update = useUpdateProject();
  const lost = project.outcome === DealOutcome.LOST;

  return (
    <Menu position='bottom-end' withinPortal>
      <Menu.Target>
        <ActionIcon
          size={44}
          variant='default'
          radius='md'
          aria-label={PROJECT_ACTIONS.more}
        >
          <IconDots size={22} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {move.previous && (
          <Menu.Item
            className='min-h-[44px] text-base'
            leftSection={<IconArrowBackUp size={20} aria-hidden />}
            onClick={move.back}
          >
            Kthe te «{move.previous.label}»
          </Menu.Item>
        )}
        <Menu.Item
          className='min-h-[44px] text-base'
          leftSection={
            lost ? (
              <IconRotate size={20} aria-hidden />
            ) : (
              <IconFlag size={20} aria-hidden />
            )
          }
          onClick={() =>
            update.mutate({
              id: project.id,
              payload: {
                outcome: lost ? DealOutcome.OPEN : DealOutcome.LOST,
              },
            })
          }
        >
          {lost ? PROJECT_ACTIONS.reopen : PROJECT_ACTIONS.markLost}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          color='danger'
          className='min-h-[44px] text-base'
          leftSection={<IconTrash size={20} aria-hidden />}
          onClick={() => open({ kind: 'delete' })}
        >
          {PROJECT_ACTIONS.delete}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};

export default ProjectMoreMenu;
