import { Box, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { apiFileUrl } from '@/utils';
import PhotoViewer, { type ViewerPhoto } from './PhotoViewer';

/**
 * A report's photos (field report, damage report) as square thumbnails;
 * a tap opens them full screen.
 */
const ReportPhotos = ({ photos }: { photos: ViewerPhoto[] }) => {
  const [viewing, setViewing] = useState<number | null>(null);
  if (photos.length === 0) return null;
  return (
    <>
      <Box className='grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6'>
        {photos.map((photo, i) => (
          <UnstyledButton
            key={photo.id}
            onClick={() => setViewing(i)}
            aria-label={`Hap foton ${i + 1} nga ${photos.length}`}
            className='overflow-hidden rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <img
              src={apiFileUrl(photo.url)}
              alt=''
              loading='lazy'
              className='aspect-square w-full bg-surface-muted object-cover'
            />
          </UnstyledButton>
        ))}
      </Box>
      <PhotoViewer photos={photos} index={viewing} onIndexChange={setViewing} />
    </>
  );
};

export default ReportPhotos;
