import { ActionIcon, Image } from '@mantine/core';
import { IconFileText, IconMapPin, IconX } from '@tabler/icons-react';
import type { DraftFileView } from '@/hooks';
import { formatDate } from '@/utils';

type DraftPhotoGridProps = {
  files: DraftFileView[];
  onRemove: (id: string) => void;
};

/**
 * The photos (or documents) about to be sent: previews with the time
 * they were taken, a pin when the place was saved, and a big remove
 * button each.
 */
const DraftPhotoGrid = ({ files, onRemove }: DraftPhotoGridProps) =>
  files.length === 0 ? null : (
    <ul className='grid grid-cols-3 gap-2'>
      {files.map((f, i) => {
        const photo = f.file.type.startsWith('image/');
        return (
          <li key={f.id} className='relative'>
            {photo ? (
              <Image
                src={f.url}
                alt={`Foto ${i + 1}`}
                radius='md'
                className='aspect-square w-full object-cover'
              />
            ) : (
              <div className='flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md bg-surface-muted p-2 text-center ring-1 ring-line'>
                <IconFileText
                  size={32}
                  className='text-secondary'
                  aria-hidden
                />
                <span className='line-clamp-2 break-all text-xs text-default'>
                  {f.file.name}
                </span>
              </div>
            )}
            {photo && f.takenAt && (
              <span className='keep-colors absolute bottom-1 left-1 flex items-center gap-0.5 rounded-md bg-navy/80 px-1.5 py-0.5 text-xs font-semibold text-on-navy'>
                {f.lat !== null && (
                  <IconMapPin size={12} aria-label='Me vendndodhje' />
                )}
                {formatDate(f.takenAt, 'HH:mm')}
              </span>
            )}
            <ActionIcon
              size={44}
              radius='xl'
              variant='filled'
              color='dark'
              aria-label={`Hiq ${photo ? 'foton' : 'skedarin'} ${i + 1}`}
              onClick={() => onRemove(f.id)}
              className='absolute right-0 top-0'
            >
              <IconX size={22} />
            </ActionIcon>
          </li>
        );
      })}
    </ul>
  );

export default DraftPhotoGrid;
