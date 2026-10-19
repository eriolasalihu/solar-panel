import { Box, Button, Text, Textarea } from '@mantine/core';
import { IconPlus, IconSparkles } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useDeleteMeeting, useMeetings } from '@/api/queries';
import { Card, ConfirmModal, SectionLabel } from '@/components/common';
import { MEETING_NOTES_PLACEHOLDER } from '@/config';
import { useMeetingNotes, useOpenParam } from '@/hooks';
import type { IMeeting } from '@/interfaces';
import MeetingDraftEditor from './MeetingDraftEditor';
import MeetingList from './MeetingList';
import MeetingRecord from './MeetingRecord';

/**
 * "Shënimet e takimeve": type the notes, turn them into minutes, review
 * and save. Moved from the old Takimet page as it was; its button sits
 * above the lists now that the page header belongs to the calendar.
 */
const MeetingNotesTab = () => {
  const { data: meetings = [], isLoading } = useMeetings();
  const deleteMeeting = useDeleteMeeting();
  const {
    notes,
    setNotes,
    draft,
    setDraft,
    selected,
    select,
    startNew,
    makeDraft,
    save,
    drafting,
    saving,
  } = useMeetingNotes(meetings);
  const [deleting, setDeleting] = useState<IMeeting>();

  // `?meeting=` (from the search) shows that meeting, once the list is here.
  const [linkedId, setLinkedId] = useOpenParam('meeting');
  useEffect(() => {
    if (!linkedId || isLoading) return;
    if (meetings.some((m) => m.id === linkedId)) select(linkedId);
    setLinkedId(null);
  }, [linkedId, isLoading, meetings, select, setLinkedId]);

  return (
    <>
      <Box className='flex justify-end'>
        <Button leftSection={<IconPlus size={18} />} onClick={startNew}>
          Shto shënime takimi
        </Button>
      </Box>

      <Box className='mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]'>
        <Box className='min-w-0'>
          <SectionLabel className='mb-1'>Të fundit</SectionLabel>
          <MeetingList
            meetings={meetings}
            loading={isLoading}
            selectedId={selected?.id}
            onSelect={select}
          />
        </Box>

        <Box className='min-w-0'>
          <Box className='mb-1 flex items-center justify-between'>
            <Text className='text-sm font-semibold text-default'>
              {selected ? 'Shënimet origjinale' : 'Shënimet tuaja'}
            </Text>
            <Text className='text-xs text-secondary'>Shqip ose anglisht</Text>
          </Box>
          <Textarea
            aria-label='Shënimet e takimit'
            placeholder={MEETING_NOTES_PLACEHOLDER}
            autosize
            minRows={14}
            maxRows={24}
            value={selected ? selected.rawNotes : notes}
            readOnly={Boolean(selected)}
            onChange={(e) => setNotes(e.currentTarget.value)}
          />
          {!selected && (
            <>
              <Text className='mt-2 text-xs text-secondary'>
                Këshilla: fillo një rresht me “Vendim:” / “Decision:” për një
                vendim, me “TODO:” ose “@Emri” për një detyrë; datat si 10.10
                ose “nesër” bëhen afate.
              </Text>
              <Button
                mt='sm'
                leftSection={<IconSparkles size={16} />}
                disabled={!notes.trim()}
                loading={drafting}
                onClick={makeDraft}
              >
                Krijo procesverbalin
              </Button>
            </>
          )}
        </Box>

        <Box className='min-w-0 lg:col-span-2 xl:col-span-1'>
          <Card>
            {selected ? (
              <MeetingRecord
                meeting={selected}
                onDelete={() => setDeleting(selected)}
              />
            ) : draft ? (
              <MeetingDraftEditor
                draft={draft}
                onChange={setDraft}
                onDiscard={() => setDraft(null)}
                onConfirm={save}
                saving={saving}
              />
            ) : (
              <Box className='flex flex-col items-center justify-center gap-2 py-16 text-center'>
                <IconSparkles size={28} aria-hidden className='text-tertiary' />
                <Text className='text-sm text-secondary'>
                  Shto shënimet dhe kliko{' '}
                  <b className='text-default'>Krijo procesverbalin</b>
                </Text>
              </Box>
            )}
          </Card>
        </Box>
      </Box>

      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi takimin'
        confirmLabel='Fshi'
        message={`Të fshihet "${deleting?.title}"? Detyrat e tij mbeten.`}
        loading={deleteMeeting.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deleteMeeting.mutate(deleting.id, {
            onSuccess: () => select(null),
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default MeetingNotesTab;
