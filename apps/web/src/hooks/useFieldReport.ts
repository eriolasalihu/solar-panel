import { useState } from 'react';
import { useCreateFieldReport } from '@/api/queries';
import { useProjectPhotoUpload } from './useProjectPhotoUpload';
import { useVoiceRecorder } from './useVoiceRecorder';

/** Which of "Zë" and "Shënim" is open under the three big buttons. */
type FieldPanel = 'voice' | 'note' | null;

/**
 * "Terreni": a field report in the making — photos (shrunk, previews
 * released), one voice message and a note — and sending it, with the
 * upload's progress.
 */
export function useFieldReport(projectId: number | null) {
  const photos = useProjectPhotoUpload();
  const voice = useVoiceRecorder();
  const [note, setNote] = useState('');
  const [panel, setPanel] = useState<FieldPanel>(null);
  const create = useCreateFieldReport();

  const empty = photos.photos.length === 0 && !voice.file && note.trim() === '';

  const togglePanel = (next: Exclude<FieldPanel, null>) =>
    setPanel((current) => (current === next ? null : next));

  const send = () => {
    if (projectId === null || empty) return;
    create.mutate(
      {
        projectId,
        note: note.trim(),
        photos: photos.files,
        voice: voice.file,
        voiceSeconds: voice.file ? voice.seconds : 0,
      },
      {
        onSuccess: () => {
          photos.clear();
          voice.discard();
          setNote('');
          setPanel(null);
        },
      },
    );
  };

  return {
    photos,
    voice,
    note,
    setNote,
    panel,
    togglePanel,
    empty,
    send,
    sending: create.isPending,
    /** 0–100 while sending, else null. */
    progress: create.progress,
  };
}
