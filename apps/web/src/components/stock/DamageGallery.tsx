import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconPhotoOff } from '@tabler/icons-react';
import { useState } from 'react';
import { IconTile, PhotoViewer } from '@/components/common';
import { DAMAGE_TEXT } from '@/config';
import type { IDamageReport } from '@/interfaces';
import { apiFileUrl } from '@/utils';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * A report's photos in the detail drawer: the chosen one large (a tap
 * opens them full screen), the others as thumbnails under it. Without
 * damage photos: the product's photo, labelled, or a "Pa foto" box.
 */
const DamageGallery = ({ report }: { report: IDamageReport }) => {
  const [active, setActive] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const { photos, product } = report;
  const current = photos[active] ?? photos[0];

  if (!current) {
    return (
      <Box className='flex items-center gap-3 rounded-xl bg-surface-muted p-3 ring-1 ring-line'>
        {product.imageUrl ? (
          <img
            src={apiFileUrl(product.imageUrl)}
            alt={product.name}
            className='h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-line'
          />
        ) : (
          <IconTile icon={IconPhotoOff} tone='neutral' size='lg' />
        )}
        <Box className='min-w-0'>
          <Text className='text-sm font-medium text-default'>
            {DAMAGE_TEXT.noPhotos}
          </Text>
          {product.imageUrl && (
            <Text className='text-[13px] text-secondary'>
              {DAMAGE_TEXT.productPhoto}
            </Text>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box className='flex flex-col gap-2'>
      <UnstyledButton
        onClick={() => setViewing(photos.indexOf(current))}
        aria-label={`Hap foton ${photos.indexOf(current) + 1} nga ${photos.length} në ekran të plotë`}
        className={`relative block aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface-muted ring-1 ring-line ${FOCUS}`}
      >
        <img
          src={apiFileUrl(current.url)}
          alt={`Foto e dëmit: ${product.name}`}
          className='h-full w-full object-cover'
        />
        {photos.length > 1 && (
          <span className='absolute bottom-2 right-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold tabular-nums text-default ring-1 ring-line'>
            {photos.indexOf(current) + 1} / {photos.length}
          </span>
        )}
      </UnstyledButton>
      {photos.length > 1 && (
        <Box className='grid grid-cols-5 gap-2'>
          {photos.map((photo, i) => (
            <UnstyledButton
              key={photo.id}
              onClick={() => setActive(i)}
              aria-label={`Foto ${i + 1}`}
              aria-pressed={photo === current}
              className={`aspect-square overflow-hidden rounded-lg ${FOCUS} ${
                photo === current ? 'ring-2 ring-primary' : 'ring-1 ring-line'
              }`}
            >
              <img
                src={apiFileUrl(photo.url)}
                alt=''
                loading='lazy'
                className='h-full w-full object-cover'
              />
            </UnstyledButton>
          ))}
        </Box>
      )}
      <PhotoViewer photos={photos} index={viewing} onIndexChange={setViewing} />
    </Box>
  );
};

export default DamageGallery;
