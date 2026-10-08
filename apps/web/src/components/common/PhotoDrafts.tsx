import { ActionIcon, Box, Image } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { PhotoDraft } from '@/hooks';

type PhotoDraftsProps = {
  photos: PhotoDraft[];
  onRemove: (id: number) => void;
  /** One more square after the previews, e.g. an "add a photo" tile. */
  trailing?: ReactNode;
};

/** Previews of the photos about to be sent, each with a remove button. */
const PhotoDrafts = ({ photos, onRemove, trailing }: PhotoDraftsProps) => (
  <Box component='ul' className='grid grid-cols-3 gap-2 sm:grid-cols-4'>
    {photos.map((photo, i) => (
      <Box component='li' key={photo.id} className='relative'>
        <Image
          src={photo.previewUrl}
          alt={`Foto ${i + 1}`}
          radius='md'
          className='aspect-square w-full object-cover'
        />
        <ActionIcon
          size={44}
          radius='xl'
          variant='filled'
          color='dark'
          aria-label={`Hiq foton ${i + 1}`}
          onClick={() => onRemove(photo.id)}
          className='absolute right-0 top-0'
        >
          <IconX size={20} />
        </ActionIcon>
      </Box>
    ))}
    {trailing && <li>{trailing}</li>}
  </Box>
);

export default PhotoDrafts;
