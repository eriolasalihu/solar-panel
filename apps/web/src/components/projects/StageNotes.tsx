import { ActionIcon, Box, Button, Text, Textarea } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useAddStageNote, useDeleteStageNote } from '@/api/queries';
import { ConfirmModal, PersonAvatar } from '@/components/common';
import { STAGE_BY_KEY } from '@/config';
import { useStockPermissions } from '@/hooks';
import type { IStageNote, ProjectStage } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type StageNotesProps = {
  projectId: number;
  stage: ProjectStage;
  notes: IStageNote[];
};

/**
 * "Çfarë ndodhi": the team's notes on one stage, oldest first, then a box
 * to add one. Works on a finished stage too, so it can be told afterwards.
 * Its author or an admin can delete a note.
 */
const StageNotes = ({ projectId, stage, notes }: StageNotesProps) => {
  const { userId, isAdmin } = useStockPermissions();
  const add = useAddStageNote();
  const remove = useDeleteStageNote();
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState<IStageNote | null>(null);
  const label = STAGE_BY_KEY[stage].label;

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    add.mutate(
      { projectId, stage, text: trimmed },
      { onSuccess: () => setText('') },
    );
  };

  return (
    <Box component='section' aria-label={`Çfarë ndodhi te «${label}»`}>
      <Text className='text-sm font-semibold text-default'>
        Çfarë ndodhi në këtë fazë
      </Text>
      {notes.length === 0 ? (
        <Text className='mt-1 text-sm text-secondary'>
          Ende pa shënime. Shkruani shkurt si shkoi faza.
        </Text>
      ) : (
        <Box component='ul' className='mt-2 flex flex-col gap-3'>
          {notes.map((note) => (
            <Box component='li' key={note.id} className='flex gap-2.5'>
              {note.author && <PersonAvatar person={note.author} size={28} />}
              <Box className='min-w-0 flex-1'>
                <Text className='text-xs text-secondary'>
                  {note.author ? `${note.author.fullName} · ` : ''}
                  {formatDayLabel(note.createdAt, { time: true })}
                </Text>
                <Text className='whitespace-pre-wrap break-words text-sm text-default'>
                  {note.text}
                </Text>
              </Box>
              {(isAdmin || note.author?.id === userId) && (
                <ActionIcon
                  size={32}
                  variant='subtle'
                  color='neutral'
                  aria-label='Fshi shënimin'
                  onClick={() => setDeleting(note)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              )}
            </Box>
          ))}
        </Box>
      )}
      <Box
        component='form'
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className='mt-3 flex flex-col gap-2 sm:flex-row sm:items-start'
      >
        <Textarea
          size='sm'
          className='flex-1'
          autosize
          minRows={1}
          maxRows={6}
          maxLength={2000}
          aria-label={`Shënim për «${label}»`}
          placeholder='P.sh. Klienti kërkoi edhe një ofertë me bateri'
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          }}
        />
        <Button
          type='submit'
          size='sm'
          variant='light'
          loading={add.isPending}
          disabled={!text.trim()}
          leftSection={<IconPlus size={16} aria-hidden />}
        >
          Shto shënim
        </Button>
      </Box>
      <ConfirmModal
        opened={deleting !== null}
        title='Fshi shënimin'
        message='Të fshihet ky shënim? Mund ta rikthesh nga Koshi brenda 30 ditëve.'
        confirmLabel='Po, fshije'
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </Box>
  );
};

export default StageNotes;
