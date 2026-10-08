import { Button, Text, UnstyledButton } from '@mantine/core';
import {
  IconMicrophone,
  IconPlayerStopFilled,
  IconTrash,
} from '@tabler/icons-react';
import { useEffect } from 'react';
import { VOICE_MAX_SECONDS } from '@/config';
import type { DraftFileView } from '@/hooks';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { formatDuration } from '@/utils';

type VoiceNoteProps = {
  /** The message saved in the draft, if any. */
  saved: DraftFileView | null;
  onSave: (file: File | null, seconds?: number) => void;
};

/**
 * The optional voice message: one big round button to record and stop,
 * then playback and "Fshi". Saved with the draft as soon as it stops.
 */
const VoiceNote = ({ saved, onSave }: VoiceNoteProps) => {
  const voice = useVoiceRecorder();
  const { file, seconds, discard } = voice;

  // A finished recording goes into the draft (and the recorder is reset).
  useEffect(() => {
    if (!file) return;
    onSave(file, seconds);
    discard();
  }, [file, seconds, onSave, discard]);

  if (!voice.supported) {
    return (
      <Text className='text-base text-secondary'>
        Ky telefon nuk incizon zë këtu. Shkruaje me mikrofonin e tastierës te
        fushat më lart.
      </Text>
    );
  }

  if (saved && !voice.recording) {
    return (
      <div className='flex flex-col gap-3'>
        <audio controls src={saved.url} className='w-full'>
          <track kind='captions' />
        </audio>
        <Button
          size='lg'
          h={56}
          variant='default'
          leftSection={<IconTrash size={22} aria-hidden />}
          onClick={() => onSave(null)}
        >
          Fshi mesazhin ({formatDuration(saved.seconds ?? 0)})
        </Button>
      </div>
    );
  }

  return (
    <div className='flex items-center gap-4'>
      <UnstyledButton
        onClick={() => (voice.recording ? voice.stop() : void voice.start())}
        aria-label={voice.recording ? 'Ndalo incizimin' : 'Fillo incizimin'}
        className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          voice.recording
            ? 'animate-pulse bg-danger-solid text-on-primary motion-reduce:animate-none'
            : 'bg-navy text-on-navy'
        }`}
      >
        {voice.recording ? (
          <IconPlayerStopFilled size={36} aria-hidden />
        ) : (
          <IconMicrophone size={36} aria-hidden />
        )}
      </UnstyledButton>
      <div aria-live='polite'>
        <Text className='text-lg font-semibold text-default'>
          {voice.recording
            ? 'Duke incizuar… prek për ta ndalur'
            : 'Prek dhe fol'}
        </Text>
        <Text className='text-base tabular-nums text-secondary'>
          {voice.recording
            ? `${formatDuration(voice.seconds)} / ${formatDuration(VOICE_MAX_SECONDS)}`
            : `Deri në ${formatDuration(VOICE_MAX_SECONDS)}`}
        </Text>
        {voice.error && (
          <Text className='text-base text-danger-fg'>{voice.error}</Text>
        )}
      </div>
    </div>
  );
};

export default VoiceNote;
