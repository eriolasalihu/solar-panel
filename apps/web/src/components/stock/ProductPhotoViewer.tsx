import { ActionIcon, Box, Modal, Text } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { ProductPhotoCredit } from '@/components/stock';

type ProductPhotoViewerProps = {
  opened: boolean;
  onClose: () => void;
  /** Full link (already through apiFileUrl). */
  src: string;
  name: string;
  credit: string | null | undefined;
};

/** One product photo full screen, on black, with its credit under it. */
const ProductPhotoViewer = ({
  opened,
  onClose,
  src,
  name,
  credit,
}: ProductPhotoViewerProps) => (
  <Modal
    opened={opened}
    onClose={onClose}
    fullScreen
    className='modal-cover'
    withCloseButton={false}
    padding={0}
    title={name}
    classNames={{
      content: 'keep-colors bg-black',
      body: 'h-full',
      header: 'sr-only',
    }}
  >
    <Box className='flex h-full flex-col'>
      <Box className='flex items-center justify-between gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-white'>
        <Text className='min-w-0 truncate text-base font-semibold'>{name}</Text>
        <ActionIcon
          size={44}
          variant='transparent'
          className='shrink-0 text-white hover:bg-white/10'
          aria-label='Mbyll'
          onClick={onClose}
          data-autofocus
        >
          <IconX size={26} />
        </ActionIcon>
      </Box>
      <Box className='flex min-h-0 flex-1 items-center justify-center'>
        <img
          src={src}
          alt={name}
          decoding='async'
          className='max-h-full max-w-full select-none object-contain'
          draggable={false}
        />
      </Box>
      <Box className='min-h-[env(safe-area-inset-bottom)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2'>
        <ProductPhotoCredit credit={credit} onDark />
      </Box>
    </Box>
  </Modal>
);

export default ProductPhotoViewer;
