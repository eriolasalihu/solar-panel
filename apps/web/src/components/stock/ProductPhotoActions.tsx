import { ActionIcon, Box, FileButton, Tooltip } from '@mantine/core';
import { IconCamera, IconCameraPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useDeleteStockProductImage,
  useUploadStockProductImage,
} from '@/api/queries';
import { ConfirmModal, UploadProgress } from '@/components/common';
import { PHOTO_MAX_SIDE } from '@/config';
import { useStockPermissions } from '@/hooks';
import useNotification from '@/hooks/useNotification';
import type { IStockProduct } from '@/interfaces';
import { resizeImage } from '@/utils';

/** The server takes photos up to 10 MB. */
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Managers add, change or remove the product's photo. On iPhone the picker
 * offers the camera and the library; the photo is shrunk (max 2000 px,
 * JPEG) before it is sent.
 */
const ProductPhotoActions = ({ product }: { product: IStockProduct }) => {
  const { canManage } = useStockPermissions();
  const upload = useUploadStockProductImage();
  const remove = useDeleteStockProductImage();
  const notify = useNotification();
  const [preparing, setPreparing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  if (!canManage) return null;

  const hasPhoto = Boolean(product.imageUrl);
  const busy = preparing || upload.isPending;

  const onPick = async (file: File | null) => {
    if (!file) return;
    setPreparing(true);
    const image = await resizeImage(file, PHOTO_MAX_SIDE);
    setPreparing(false);
    if (image.size > MAX_BYTES) {
      notify.error('Fotoja është më e madhe se 10 MB. Zgjidhni një tjetër.');
      return;
    }
    upload.mutate({ id: product.id, image });
  };

  return (
    <Box className='flex flex-col items-end gap-2'>
      {/* Round, on the photo's corner: change it, remove it. */}
      <Box className='flex items-center gap-1.5'>
        <FileButton onChange={(f) => void onPick(f)} accept='image/*'>
          {(props) => (
            <Tooltip label={hasPhoto ? 'Ndrysho foton' : 'Shto foto'}>
              <ActionIcon
                {...props}
                size={34}
                radius='xl'
                variant='white'
                color='dark'
                className='shadow-card'
                loading={busy}
                aria-label={hasPhoto ? 'Ndrysho foton' : 'Shto foto'}
              >
                {hasPhoto ? (
                  <IconCamera size={17} aria-hidden />
                ) : (
                  <IconCameraPlus size={17} aria-hidden />
                )}
              </ActionIcon>
            </Tooltip>
          )}
        </FileButton>
        {hasPhoto && (
          <Tooltip label='Hiq foton'>
            <ActionIcon
              size={34}
              radius='xl'
              variant='white'
              color='danger'
              className='shadow-card'
              disabled={busy}
              aria-label='Hiq foton'
              onClick={() => setConfirming(true)}
            >
              <IconTrash size={17} aria-hidden />
            </ActionIcon>
          </Tooltip>
        )}
      </Box>
      <UploadProgress percent={upload.progress} />

      <ConfirmModal
        opened={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(product.id, { onSuccess: () => setConfirming(false) })
        }
        title='Të hiqet fotoja?'
        message={`Fotoja e "${product.name}" do të hiqet. Në vend të saj do të shfaqet ikona e kategorisë.`}
        confirmLabel='Po, hiqe foton'
        loading={remove.isPending}
      />
    </Box>
  );
};

export default ProductPhotoActions;
