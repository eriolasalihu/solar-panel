import { ActionIcon, Box, Loader, Text, UnstyledButton } from '@mantine/core';
import { IconCamera, IconX } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { apiFileUrl } from '@/utils';
import type { PhotoKind, TripPhoto } from '../api/transporti';
import { useRemoveTripPhoto, useUploadTripPhoto } from '../queries';

/**
 * The photo slots of a phone screen (Ngarkimi: «Ngarkesa nga prapa»,
 * «Rripat»; Pranimi: «Paleta», «Panelet»): a dashed box with a camera
 * that opens the phone's camera; the photo goes up at once and shows in
 * its slot. What a claim needs (the DMEGC manual).
 */
const TripPhotos = ({
  tripId,
  slots,
  photos,
  disabled = false,
}: {
  tripId: number;
  slots: { kind: PhotoKind; label: string }[];
  photos: TripPhoto[];
  disabled?: boolean;
}) => {
  const upload = useUploadTripPhoto();
  const remove = useRemoveTripPhoto();
  const [busy, setBusy] = useState<PhotoKind | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<PhotoKind | null>(null);

  const pick = (kind: PhotoKind) => {
    pending.current = kind;
    input.current?.click();
  };

  const send = (file: File | undefined) => {
    const kind = pending.current;
    if (!file || !kind) return;
    setBusy(kind);
    upload.mutate(
      { id: tripId, kind, file },
      { onSettled: () => setBusy(null) },
    );
  };

  return (
    <Box className='grid grid-cols-2 gap-3'>
      <input
        ref={input}
        type='file'
        accept='image/*'
        capture='environment'
        className='hidden'
        onChange={(e) => {
          send(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      {slots.map((slot) => {
        const mine = photos.filter((p) => p.kind === slot.kind);
        const shown = mine[mine.length - 1];
        return (
          <Box key={slot.kind} className='flex flex-col gap-1'>
            {shown ? (
              <Box className='relative h-24 overflow-hidden rounded-xl border border-line'>
                <img
                  src={apiFileUrl(shown.url)}
                  alt={slot.label}
                  className='h-full w-full object-cover'
                />
                {!disabled && (
                  <ActionIcon
                    size='sm'
                    radius='xl'
                    variant='white'
                    className='absolute right-1 top-1'
                    aria-label={`Hiq foton: ${slot.label}`}
                    loading={remove.isPending}
                    onClick={() => remove.mutate(shown.id)}
                  >
                    <IconX size={14} />
                  </ActionIcon>
                )}
              </Box>
            ) : (
              <UnstyledButton
                onClick={() => pick(slot.kind)}
                disabled={disabled || busy !== null}
                className='flex h-24 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong text-secondary hover:bg-surface-muted disabled:opacity-60'
              >
                {busy === slot.kind ? (
                  <Loader size='sm' />
                ) : (
                  <IconCamera size={20} aria-hidden />
                )}
                <Text className='text-xs font-medium text-default'>
                  {slot.label}
                </Text>
              </UnstyledButton>
            )}
            {shown && !disabled && (
              <UnstyledButton
                onClick={() => pick(slot.kind)}
                className='self-start text-xs font-medium text-primary hover:underline'
              >
                {slot.label}: shto edhe një
              </UnstyledButton>
            )}
            {mine.length > 1 && (
              <Text className='text-xs text-secondary'>{mine.length} foto</Text>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

export default TripPhotos;
