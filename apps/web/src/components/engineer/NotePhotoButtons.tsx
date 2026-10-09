import { Button } from '@mantine/core';
import { IconCamera, IconPhoto } from '@tabler/icons-react';
import { useRef } from 'react';

type NotePhotoButtonsProps = {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
};

/**
 * "Bëj foto" opens the back camera straight away; "Nga galeria" picks
 * photos already taken (several at once).
 */
const NotePhotoButtons = ({ onFiles, disabled }: NotePhotoButtonsProps) => {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const take = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) onFiles(files);
  };

  return (
    <div className='flex gap-2'>
      <input
        ref={camera}
        type='file'
        accept='image/*'
        capture='environment'
        hidden
        onChange={(e) => take(e.currentTarget)}
      />
      <input
        ref={gallery}
        type='file'
        accept='image/*'
        multiple
        hidden
        onChange={(e) => take(e.currentTarget)}
      />
      <Button
        size='md'
        variant='light'
        className='flex-1'
        disabled={disabled}
        leftSection={<IconCamera size={20} aria-hidden />}
        onClick={() => camera.current?.click()}
      >
        Bëj foto
      </Button>
      <Button
        size='md'
        variant='default'
        className='flex-1'
        disabled={disabled}
        leftSection={<IconPhoto size={20} aria-hidden />}
        onClick={() => gallery.current?.click()}
      >
        Nga galeria
      </Button>
    </div>
  );
};

export default NotePhotoButtons;
