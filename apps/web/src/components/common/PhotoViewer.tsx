import { ActionIcon, Box, Modal, Text } from '@mantine/core';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconX,
} from '@tabler/icons-react';
import { useRef, type KeyboardEvent, type TouchEvent } from 'react';
import { apiFileUrl } from '@/utils';
import { cx } from '@/components/common';

/**
 * A photo the viewer can show: a project file, a damage report's photo…
 * Without `downloadUrl` the download button saves `url`.
 */
export type ViewerPhoto = {
  id: number;
  url: string;
  downloadUrl?: string;
  name?: string;
};

type PhotoViewerProps = {
  photos: ViewerPhoto[];
  /** The open photo; null when closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
};

/** A swipe shorter than this (px) is a tap, not a swipe. */
const SWIPE_MIN = 50;

/**
 * Photos full screen, on black: swipe (or the arrows, or ← →) to go
 * through them.
 */
const PhotoViewer = ({ photos, index, onIndexChange }: PhotoViewerProps) => {
  const touchX = useRef<number | null>(null);
  const photo = index === null ? undefined : photos[index];
  const go = (step: number) =>
    index !== null &&
    onIndexChange((index + step + photos.length) % photos.length);
  const close = () => onIndexChange(null);

  const onTouchStart = (e: TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const end = e.changedTouches[0]?.clientX;
    if (touchX.current !== null && end !== undefined) {
      const dx = end - touchX.current;
      if (Math.abs(dx) >= SWIPE_MIN) go(dx < 0 ? 1 : -1);
    }
    touchX.current = null;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  };

  const several = photos.length > 1;
  const navButton =
    'absolute top-1/2 -translate-y-1/2 bg-white/15 text-white hover:bg-white/25';

  return (
    <Modal
      opened={Boolean(photo)}
      onClose={close}
      fullScreen
      className='modal-cover'
      withCloseButton={false}
      padding={0}
      classNames={{ content: 'keep-colors bg-black', body: 'h-full' }}
    >
      {photo && (
        <Box
          className='relative flex h-full flex-col'
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onKeyDown={onKeyDown}
        >
          <Box className='flex items-center justify-between gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-white'>
            <Text className='text-base' aria-live='polite'>
              {(index ?? 0) + 1} / {photos.length}
            </Text>
            <Box className='flex gap-2'>
              <ActionIcon
                component='a'
                href={apiFileUrl(photo.downloadUrl ?? photo.url)}
                size={44}
                variant='transparent'
                className='text-white hover:bg-white/10'
                aria-label='Shkarko foton'
              >
                <IconDownload size={24} />
              </ActionIcon>
              <ActionIcon
                size={44}
                variant='transparent'
                className='text-white hover:bg-white/10'
                aria-label='Mbyll'
                onClick={close}
                data-autofocus
              >
                <IconX size={26} />
              </ActionIcon>
            </Box>
          </Box>
          <Box className='flex min-h-0 flex-1 items-center justify-center pb-[env(safe-area-inset-bottom)]'>
            <img
              src={apiFileUrl(photo.url)}
              alt={photo.name ?? `Foto ${(index ?? 0) + 1}`}
              className='max-h-full max-w-full select-none object-contain'
              draggable={false}
            />
          </Box>
          {several && (
            <>
              <ActionIcon
                size={48}
                radius='xl'
                className={cx(navButton, 'left-3')}
                aria-label='Foto e mëparshme'
                onClick={() => go(-1)}
              >
                <IconChevronLeft size={28} />
              </ActionIcon>
              <ActionIcon
                size={48}
                radius='xl'
                className={cx(navButton, 'right-3')}
                aria-label='Foto tjetër'
                onClick={() => go(1)}
              >
                <IconChevronRight size={28} />
              </ActionIcon>
            </>
          )}
        </Box>
      )}
    </Modal>
  );
};

export default PhotoViewer;
