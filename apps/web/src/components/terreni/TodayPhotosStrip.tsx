import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconPhoto } from '@tabler/icons-react';
import { useState } from 'react';
import { PhotoViewer } from '@/components/common';
import type { FieldProjectSummary } from '@/interfaces';
import { apiFileUrl, pluralize } from '@/utils';

/**
 * "Fotot e sotme nga terreni": today's photos from every site, straight on
 * the page (no card around them): a small heading with the count, then one
 * row of rounded photos that scrolls sideways, the project's name on each
 * photo over a soft dark fade; a tap opens them full screen. Hidden when
 * no photo came in today.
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
    <Box component='section' aria-label='Fotot e sotme nga terreni'>
      <Box className='mb-2 flex items-center gap-2'>
        <IconPhoto size={16} aria-hidden className='text-secondary' />
        <Text component='h2' className='text-sm font-semibold text-default'>
          Fotot e sotme nga terreni
        </Text>
        <span className='rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-secondary ring-1 ring-line'>
          {pluralize(photos.length, 'foto', 'foto')}
        </span>
      </Box>
      <Box className='-mx-4 overflow-x-auto px-4 pb-1 lg:-mx-5 lg:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
        <Box component='ul' className='flex w-max gap-3'>
          {photos.map((photo, i) => (
            <li key={`${photo.reportId}-${i}`}>
              <UnstyledButton
                onClick={() => setViewing(i)}
                aria-label={`Hap foton ${i + 1}: ${photo.title}`}
                className='group relative block h-32 w-32 overflow-hidden rounded-xl bg-surface-muted shadow-sm ring-1 ring-line transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
              >
                <img
                  src={apiFileUrl(photo.url)}
                  alt=''
                  loading='lazy'
                  className='h-full w-full object-cover transition-transform duration-300 group-hover:scale-105'
                />
                {/* The name on the photo, readable on any picture. */}
                <span className='keep-colors absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] font-medium leading-tight text-white'>
                  <span className='line-clamp-2'>{photo.title}</span>
                </span>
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
