import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, FileButton, Text, Textarea } from '@mantine/core';
import { IconCamera, IconMicrophone } from '@tabler/icons-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useCreateProjectReport } from '@/api/queries';
import { FormModal, PhotoDrafts, UploadProgress } from '@/components/common';
import { PROJECT_ACTIONS, REPORT_MAX_PHOTOS } from '@/config';
import { useProjectPhotoUpload } from '@/hooks';
import { projectReportSchema, type ProjectReportFormValues } from '@/schema';
import { pluralize } from '@/utils';

type ReportFormModalProps = {
  projectId: number;
  opened: boolean;
  onClose: () => void;
};

/**
 * "Shkruaj raport": what was done on site today, with photos. On an
 * iPhone "Shto foto" offers the camera or the library; photos are shrunk
 * before they are sent.
 */
const ReportFormModal = ({
  projectId,
  opened,
  onClose,
}: ReportFormModalProps) => {
  const create = useCreateProjectReport(projectId);
  const photos = useProjectPhotoUpload();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectReportFormValues>({
    resolver: zodResolver(projectReportSchema),
    defaultValues: { text: '' },
  });
  const { clear } = photos;

  useEffect(() => {
    // A fresh sheet each time; the photos' previews are released on close
    // (an upload in progress keeps its own copy of the files).
    if (opened) reset({ text: '' });
    else clear();
  }, [opened, reset, clear]);

  const count = photos.photos.length;

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={PROJECT_ACTIONS.report}
      onSubmit={(e) =>
        void handleSubmit((v) =>
          create.mutate(
            { text: v.text.trim(), photos: photos.files },
            { onSuccess: onClose },
          ),
        )(e)
      }
      submitLabel='Ruaj raportin'
      summary={
        count > 0
          ? `Raporti do të ruhet me ${pluralize(count, 'foto', 'foto')}.`
          : 'Raporti do të ruhet pa foto.'
      }
      loading={create.isPending}
      disabled={photos.preparing}
    >
      <Box>
        <Textarea
          size='md'
          label='Çka u bë sot?'
          placeholder='p.sh. U montuan 64 nga 96 panele. Nesër kabllimi DC.'
          withAsterisk
          autosize
          minRows={5}
          maxRows={12}
          enterKeyHint='enter'
          {...register('text')}
          error={errors.text?.message}
        />
        <Text className='mt-2 flex items-start gap-2 text-sm text-secondary'>
          <IconMicrophone size={18} className='mt-0.5 shrink-0' aria-hidden />
          Në iPhone mund të flisni në vend që të shkruani: shtypni mikrofonin te
          tastiera.
        </Text>
      </Box>

      <Box className='flex flex-col gap-3'>
        <FileButton
          onChange={(files) => void photos.add(files)}
          accept='image/*'
          multiple
          disabled={photos.full}
        >
          {(props) => (
            <Button
              {...props}
              size='lg'
              variant='light'
              leftSection={<IconCamera size={22} aria-hidden />}
              loading={photos.preparing}
            >
              Shto foto
            </Button>
          )}
        </FileButton>
        <Text className='text-sm text-secondary'>
          Deri në {REPORT_MAX_PHOTOS} foto.
          {photos.skipped > 0 &&
            ` ${pluralize(photos.skipped, 'foto nuk u shtua', 'foto nuk u shtuan')}, sepse u arrit kufiri.`}
        </Text>
        {count > 0 && (
          <PhotoDrafts photos={photos.photos} onRemove={photos.remove} />
        )}
      </Box>

      <UploadProgress percent={create.progress} />
    </FormModal>
  );
};

export default ReportFormModal;
