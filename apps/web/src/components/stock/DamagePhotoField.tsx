import { FileButton, Loader, Text, UnstyledButton } from '@mantine/core';
import { IconCameraPlus, IconPhotoPlus } from '@tabler/icons-react';
import { useState, type DragEvent } from 'react';
import { IconTile, PhotoDrafts } from '@/components/common';
import { DAMAGE_MAX_PHOTOS } from '@/config';
import type { useProjectPhotoUpload } from '@/hooks';
import { pluralize } from '@/utils';

type DamagePhotoFieldProps = {
  photos: ReturnType<typeof useProjectPhotoUpload>;
};

const imagesOf = (e: DragEvent) =>
  Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));

/**
 * The report's photos: one big tile ("Bëj foto ose zgjidhni nga
 * galeria"; the phone offers camera or gallery, a computer also takes a
 * dropped photo), then the previews in a grid with a small "Shto" tile.
 */
const DamagePhotoField = ({ photos }: DamagePhotoFieldProps) => {
  const [over, setOver] = useState(false);
  const hasPhotos = photos.photos.length > 0;

  const drop = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      void photos.add(imagesOf(e));
    },
  };

  const tile = (big: boolean) => (
    <FileButton
      onChange={(files) => void photos.add(files)}
      accept='image/*'
      multiple
      disabled={photos.full}
    >
      {(props) => (
        <UnstyledButton
          {...props}
          {...drop}
          disabled={photos.full}
          aria-label={big ? undefined : 'Shto foto'}
          className={`flex w-full items-center rounded-xl border border-dashed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 ${
            big
              ? 'min-h-[72px] gap-3 px-4 py-3 text-left'
              : 'aspect-square flex-col justify-center gap-1 p-2 text-center'
          } ${
            over
              ? 'border-primary bg-primary-soft'
              : 'border-line-strong bg-surface-muted hover:border-primary hover:bg-primary-soft'
          }`}
        >
          {photos.preparing ? (
            <Loader size='sm' />
          ) : big ? (
            <IconTile icon={IconCameraPlus} size='md' />
          ) : (
            <IconPhotoPlus size={22} aria-hidden className='text-primary-fg' />
          )}
          {big ? (
            <span className='min-w-0'>
              <Text className='text-sm font-semibold text-default'>
                Bëj foto ose zgjidhni nga galeria
              </Text>
              <Text className='text-[13px] text-secondary'>
                Deri në {DAMAGE_MAX_PHOTOS} foto · ose tërhiqini këtu
              </Text>
            </span>
          ) : (
            <Text className='text-[13px] font-semibold text-primary-fg'>
              Shto
            </Text>
          )}
        </UnstyledButton>
      )}
    </FileButton>
  );

  return (
    <>
      {hasPhotos ? (
        <PhotoDrafts
          photos={photos.photos}
          onRemove={photos.remove}
          trailing={!photos.full && tile(false)}
        />
      ) : (
        tile(true)
      )}
      {hasPhotos && (
        <Text className='-mt-2 text-[13px] text-secondary'>
          {pluralize(photos.photos.length, 'foto', 'foto')} nga{' '}
          {DAMAGE_MAX_PHOTOS}
        </Text>
      )}
      {photos.skipped > 0 && (
        <Text className='text-base text-warning-fg'>
          {pluralize(photos.skipped, 'foto nuk u shtua', 'foto nuk u shtuan')}:
          deri në {DAMAGE_MAX_PHOTOS} për raport.
        </Text>
      )}
    </>
  );
};

export default DamagePhotoField;
