import { Box, Text, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { PhotoViewer } from '@/components/common';
import type { FieldProjectSummary } from '@/interfaces';
import { apiFileUrl } from '@/utils';

/**
 * "Fotot e sotme": today's photos from every site in one row that scrolls
 * sideways, each with its project's name; a tap opens them full screen.
 */
const TodayPhotosStrip = ({
  projects,
}: {
  projects: FieldProjectSummary[];
}) => {
  const [viewing, setViewing] = useState<number | null>(null);
  const photos = projects.flatMap((p) =>
    p.todayPhotos.map((photo) => ({ ...photo, title: p.title })),
  );
  if (photos.length === 0) return null;
  const viewer = photos.map((p, i) => ({ id: i, url: p.url, name: p.title }));

  return (
    <Box component='section' aria-label='Fotot e sotme'>
      <Text className='mb-2 text-sm font-semibold text-default'>
        Fotot e sotme nga terreni
      </Text>
      <Box className='-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden'>
        <Box component='ul' className='flex w-max gap-2'>
          {photos.map((photo, i) => (
            <li key={`${photo.reportId}-${i}`}>
              <UnstyledButton
                onClick={() => setViewing(i)}
                aria-label={`Hap foton ${i + 1}: ${photo.title}`}
                className='block w-28 overflow-hidden rounded-lg ring-1 ring-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <img
                  src={apiFileUrl(photo.url)}
                  alt=''
                  loading='lazy'
                  className='aspect-[4/3] w-full bg-surface-muted object-cover'
                />
                <Text className='truncate bg-surface px-2 py-1 text-[12px] text-secondary'>
                  {photo.title}
                </Text>
              </UnstyledButton>
            </li>
          ))}
        </Box>
      </Box>
      <PhotoViewer photos={viewer} index={viewing} onIndexChange={setViewing} />
    </Box>
  );
};

export default TodayPhotosStrip;
