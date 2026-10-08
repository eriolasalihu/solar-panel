import { useState } from 'react';
import { useCreateMeeting, useDraftMeeting } from '@/api/queries';
import type { IMeeting, IMeetingDraft, MeetingPayload } from '@/interfaces';

/** What gets saved: the reviewed draft, minus blank decisions and tasks. */
const toPayload = (draft: IMeetingDraft, rawNotes: string): MeetingPayload => ({
  title: draft.title,
  heldAt: draft.heldAt,
  summary: draft.summary,
  attendeeIds: draft.attendeeIds,
  projectId: draft.projectId,
  rawNotes,
  decisions: draft.decisions.map((d) => d.trim()).filter(Boolean),
  tasks: draft.tasks.filter((t) => t.title.trim()),
});

/**
 * The meetings page flow: type notes, turn them into a draft, review it,
 * save it. Picking a saved meeting shows it instead of the draft.
 */
export function useMeetingNotes(meetings: IMeeting[]) {
  const draftMeeting = useDraftMeeting();
  const createMeeting = useCreateMeeting();

  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState<IMeetingDraft | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = meetings.find((m) => m.id === selectedId) ?? null;

  /** Show a saved meeting, or `null` to go back to the notes and draft. */
  const select = (id: number | null) => {
    setSelectedId(id);
    setDraft(null);
  };

  const startNew = () => {
    setSelectedId(null);
    setDraft(null);
    setNotes('');
  };

  const makeDraft = () => draftMeeting.mutate(notes, { onSuccess: setDraft });

  const save = () => {
    if (!draft) return;
    createMeeting.mutate(toPayload(draft, notes), {
      onSuccess: (saved) => {
        setDraft(null);
        setNotes('');
        setSelectedId(saved.id);
      },
    });
  };

  return {
    notes,
    setNotes,
    draft,
    setDraft,
    selected,
    select,
    startNew,
    makeDraft,
    save,
    drafting: draftMeeting.isPending,
    saving: createMeeting.isPending,
  };
}
