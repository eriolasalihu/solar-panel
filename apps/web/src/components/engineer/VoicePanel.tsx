import { Box, Button, Text, UnstyledButton } from '@mantine/core';
import {
  IconMicrophone,
  IconPlayerStopFilled,
  IconTrash,
} from '@tabler/icons-react';
import { Callout, Card } from '@/components/common';
import { ENGINEER_TEXT, VOICE_MAX_SECONDS } from '@/config';
import type { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { formatDuration } from '@/utils';

type VoicePanelProps = {
  voice: ReturnType<typeof useVoiceRecorder>;
  /** Where to go when the browser can't record: the note. */
  onUseKeyboard: () => void;
};

/** "Zë": one big record/stop button, the time, then playback. */
const VoicePanel = ({ voice, onUseKeyboard }: VoicePanelProps) => {
  if (!voice.supported) {
    return (
      <Card muted padding='none' className='flex flex-col gap-3 p-4'>
        <Text className='text-base text-default'>
          {ENGINEER_TEXT.voiceUnsupported}
        </Text>
        <Button size='lg' variant='default' onClick={onUseKeyboard}>
          Hap «Shënim»
        </Button>
      </Card>
    );
  }
  return (
    <Card
      muted
      padding='none'
      className='flex flex-col items-center gap-3 p-4 text-center'
    >
      <UnstyledButton
        onClick={() => (voice.recording ? voice.stop() : void voice.start())}
        aria-label={voice.recording ? 'Ndalo incizimin' : 'Fillo incizimin'}
        className={`flex h-20 w-20 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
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
      <Text
        aria-live='polite'
        className='text-2xl font-bold tabular-nums text-default'
      >
        {formatDuration(voice.seconds)}
      </Text>
      <Text className='text-base text-secondary'>
        {voice.recording
          ? 'Duke incizuar… shtyp për ta ndalur.'
          : `Shtyp dhe fol. Deri në ${formatDuration(VOICE_MAX_SECONDS)} minuta.`}
      </Text>
      {voice.error && (
        <Callout tone='danger' role='alert' className='w-full text-left'>
          {voice.error}
        </Callout>
      )}
      {voice.url && !voice.recording && (
        <Box className='flex w-full flex-col gap-2'>
          <audio controls src={voice.url} className='w-full'>
            <track kind='captions' />
          </audio>
          <Text className='text-base text-secondary'>
            {ENGINEER_TEXT.voiceTranscriptSoon}
          </Text>
          <Button
            size='md'
            variant='subtle'
            color='danger'
            leftSection={<IconTrash size={20} aria-hidden />}
            onClick={voice.discard}
          >
            Fshije mesazhin
          </Button>
        </Box>
      )}
    </Card>
  );
};

export default VoicePanel;
