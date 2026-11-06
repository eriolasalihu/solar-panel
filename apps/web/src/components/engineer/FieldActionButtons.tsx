import { Box, FileButton, Loader, Text, UnstyledButton } from '@mantine/core';
import {
  IconCamera,
  IconMicrophone,
  IconNote,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';

type FieldActionButtonsProps = {
  onPhotos: (files: File[]) => void;
  photoCount: number;
  photosBusy: boolean;
  photosFull: boolean;
  voiceOpen: boolean;
  hasVoice: boolean;
  onVoice: () => void;
  noteOpen: boolean;
  hasNote: boolean;
  onNote: () => void;
};

const SQUARE =
  'relative flex aspect-square min-h-[96px] w-full flex-col items-center justify-center gap-2 rounded-2xl text-lg font-bold max-sm:aspect-auto max-sm:min-h-[76px] max-sm:gap-1.5 max-sm:rounded-xl ring-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60';

const squareClass = (active: boolean) =>
  `${SQUARE} ${
    active
      ? 'bg-accent text-on-accent ring-accent'
      : 'bg-surface-muted text-navy-fg ring-line hover:bg-surface'
  }`;

/** A small count in the corner: 3 photos, a voice message, a note. */
const Badge = ({ children }: { children: ReactNode }) => (
  <span className='absolute right-2 top-2 rounded-full bg-navy px-2 py-0.5 text-sm font-bold max-sm:px-1.5 max-sm:text-xs text-on-navy'>
    {children}
  </span>
);

const Face = ({ icon: FaceIcon, label }: { icon: Icon; label: string }) => (
  <>
    <FaceIcon size={36} stroke={1.6} className='max-sm:size-6' aria-hidden />
    <Text component='span' className='text-lg font-bold max-sm:text-sm'>
      {label}
    </Text>
  </>
);

/**
 * "Foto", "Zë", "Shënim": three big squares (shorter tiles on phones). "Foto" opens the camera
 * (or the library) straight away; the other two open their panel below.
 */
const FieldActionButtons = ({
  onPhotos,
  photoCount,
  photosBusy,
  photosFull,
  voiceOpen,
  hasVoice,
  onVoice,
  noteOpen,
  hasNote,
  onNote,
}: FieldActionButtonsProps) => (
  <Box className='grid grid-cols-3 gap-3'>
    <FileButton
      onChange={onPhotos}
      accept='image/*'
      capture='environment'
      multiple
      disabled={photosFull}
    >
      {(props) => (
        <UnstyledButton
          {...props}
          className={squareClass(false)}
          aria-label={`Foto${photoCount > 0 ? `, ${photoCount} të shtuara` : ''}`}
        >
          {photosBusy ? (
            <Loader size={28} aria-hidden />
          ) : (
            <Face icon={IconCamera} label='Foto' />
          )}
          {photoCount > 0 && <Badge>{photoCount}</Badge>}
        </UnstyledButton>
      )}
    </FileButton>
    <UnstyledButton
      className={squareClass(voiceOpen)}
      aria-expanded={voiceOpen}
      onClick={onVoice}
    >
      <Face icon={IconMicrophone} label='Zë' />
      {hasVoice && <Badge>1</Badge>}
    </UnstyledButton>
    <UnstyledButton
      className={squareClass(noteOpen)}
      aria-expanded={noteOpen}
      onClick={onNote}
    >
      <Face icon={IconNote} label='Shënim' />
      {hasNote && <Badge>✓</Badge>}
    </UnstyledButton>
  </Box>
);

export default FieldActionButtons;
