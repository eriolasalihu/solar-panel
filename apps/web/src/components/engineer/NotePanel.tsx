import { Text, Textarea } from '@mantine/core';
import { IconMicrophone } from '@tabler/icons-react';
import { ENGINEER_TEXT } from '@/config';

type NotePanelProps = {
  value: string;
  onChange: (value: string) => void;
};

/** "Shënim": a big text field; the iPhone keyboard's microphone types too. */
const NotePanel = ({ value, onChange }: NotePanelProps) => (
  <div>
    <Textarea
      size='md'
      label='Shënim'
      placeholder='p.sh. Kanali 40 m gati. Nesër panelet.'
      autosize
      minRows={4}
      maxRows={10}
      data-autofocus
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
    <Text className='mt-2 flex items-start gap-2 text-sm text-secondary'>
      <IconMicrophone size={18} className='mt-0.5 shrink-0' aria-hidden />
      {ENGINEER_TEXT.noteHint}
    </Text>
  </div>
);

export default NotePanel;
