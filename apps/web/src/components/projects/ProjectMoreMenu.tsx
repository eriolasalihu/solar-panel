import { ActionIcon, Menu } from '@mantine/core';
import {
  IconArrowBackUp,
  IconArrowRight,
  IconCalendarEvent,
  IconDots,
  IconFlag,
  IconPencil,
  IconRotate,
  IconTrash,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useUpdateProject } from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { DealOutcome } from '@/interfaces';

/**
 * The rarely used actions, out of the way: back one stage, mark the
 * project lost (or reopen it), delete it. On a phone, where the side cards
 * are hidden, it also holds their actions: next stage, deadline, edit.
 */
const ProjectMoreMenu = () => {
  const { project, open } = useProjectActions();
  const move = useProjectStageMove(project);
  const update = useUpdateProject();
  const lost = project.outcome === DealOutcome.LOST;
  // Going back a stage reopens a finished step: asked first.
  const [goingBack, setGoingBack] = useState(false);

  return (
    <>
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
          {move.next && (
            <Menu.Item
              className='min-h-[44px] text-base sm:hidden'
              leftSection={<IconArrowRight size={20} aria-hidden />}
              onClick={() => open({ kind: 'advance', force: false })}
            >
              Kalo te {move.next.label}
            </Menu.Item>
          )}
          <Menu.Item
            className='min-h-[44px] text-base sm:hidden'
            leftSection={<IconCalendarEvent size={20} aria-hidden />}
            onClick={() => open({ kind: 'dueDate' })}
          >
            {PROJECT_ACTIONS.changeDue}
          </Menu.Item>
          <Menu.Item
            className='min-h-[44px] text-base sm:hidden'
            leftSection={<IconPencil size={20} aria-hidden />}
            onClick={() => open({ kind: 'edit' })}
          >
            {PROJECT_ACTIONS.edit}
          </Menu.Item>
          <Menu.Divider className='sm:hidden' />
          {move.previous && (
            <Menu.Item
              className='min-h-[44px] text-base'
              leftSection={<IconArrowBackUp size={20} aria-hidden />}
              onClick={() => setGoingBack(true)}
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
      <ConfirmModal
        opened={goingBack && Boolean(move.previous)}
        title='Kthe një fazë mbrapa'
        message={`Projekti «${project.title}» kthehet nga «${move.current.label}» te «${move.previous?.label ?? ''}». Afati i fazës hiqet. Nëse ndryshon mendje, shtyp «Zhbëj» te njoftimi.`}
        submitLabel={`Po, kthe te «${move.previous?.label ?? ''}»`}
        tone='warning'
        loading={move.pending}
        onClose={() => setGoingBack(false)}
        onConfirm={() => move.back(() => setGoingBack(false))}
      />
    </>
  );
};

export default ProjectMoreMenu;
