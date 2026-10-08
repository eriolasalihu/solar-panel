import { Button } from '@mantine/core';
import { IconCamera, IconFileUpload, IconPhoto } from '@tabler/icons-react';
import { useRef } from 'react';

type CameraButtonsProps = {
  onFiles: (files: File[]) => void;
  /** "Bëj foto" by default. */
  label?: string;
  /** No room for more, or still preparing the last ones. */
  disabled?: boolean;
  /** PDF / DWG instead of photos (FILE fields). */
  documents?: boolean;
};

/**
 * Camera first: one big button opens the camera straight away (back
 * camera); a smaller one picks photos already taken. For documents, one
 * button picks PDF/DWG files.
 */
const CameraButtons = ({
  onFiles,
  label = 'Bëj foto',
  disabled = false,
  documents = false,
}: CameraButtonsProps) => {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const take = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) onFiles(files);
  };

  if (documents) {
    return (
      <>
        <input
          ref={gallery}
          type='file'
          accept='.pdf,.dwg,application/pdf'
          multiple
          hidden
          onChange={(e) => take(e.currentTarget)}
        />
        <Button
          size='xl'
          h={60}
          variant='default'
          fullWidth
          disabled={disabled}
          leftSection={<IconFileUpload size={26} aria-hidden />}
          onClick={() => gallery.current?.click()}
        >
          {label}
        </Button>
      </>
    );
  }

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
        size='xl'
        h={64}
        color='navy'
        className='flex-1 text-xl'
        disabled={disabled}
        leftSection={<IconCamera size={30} aria-hidden />}
        onClick={() => camera.current?.click()}
      >
        {label}
      </Button>
      <Button
        size='xl'
        h={64}
        w={72}
        px={0}
        variant='default'
        disabled={disabled}
        aria-label='Zgjidh nga galeria'
        onClick={() => gallery.current?.click()}
      >
        <IconPhoto size={28} aria-hidden />
      </Button>
    </div>
  );
};

export default CameraButtons;
