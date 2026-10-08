import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, FileButton, Select, Text } from '@mantine/core';
import { IconFileUpload } from '@tabler/icons-react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useUploadProjectFile } from '@/api/queries';
import { FormModal, UploadProgress } from '@/components/common';
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORIES,
  PHOTO_CATEGORY,
  PROJECT_ACTIONS,
  UPLOAD_MAX_MB,
} from '@/config';
import { ProjectFileKind } from '@/interfaces';
import {
  projectDocumentSchema,
  type ProjectDocumentFormValues,
} from '@/schema';

type DocumentUploadModalProps = {
  projectId: number;
  opened: boolean;
  onClose: () => void;
};

const EMPTY: ProjectDocumentFormValues = { category: '', file: null };

/** "Ngarko dokument": the offer, the contract, the scheme, KEDS papers… */
const DocumentUploadModal = ({
  projectId,
  opened,
  onClose,
}: DocumentUploadModalProps) => {
  const upload = useUploadProjectFile(projectId);
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProjectDocumentFormValues>({
    resolver: zodResolver(projectDocumentSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (opened) reset(EMPTY);
  }, [opened, reset]);

  const { file, category } = watch();

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={PROJECT_ACTIONS.uploadDocument}
      onSubmit={(e) =>
        void handleSubmit(
          (v) =>
            v.file &&
            upload.mutate(
              {
                file: v.file,
                // A picture filed under "Fotot" counts as a site photo
                // (e.g. the handover photos the server looks for).
                kind:
                  v.category === PHOTO_CATEGORY &&
                  v.file.type.startsWith('image/')
                    ? ProjectFileKind.PHOTO
                    : ProjectFileKind.DOCUMENT,
                category: v.category,
              },
              { onSuccess: onClose },
            ),
        )(e)
      }
      submitLabel='Ngarko'
      summary={
        file
          ? `Do të ngarkohet «${file.name}»${category ? ` si ${category}` : ''}.`
          : 'Zgjidhni dokumentin.'
      }
      loading={upload.isPending}
    >
      <Controller
        control={control}
        name='category'
        render={({ field }) => (
          <Select
            size='md'
            label='Çfarë dokumenti është?'
            withAsterisk
            placeholder='Zgjidhni'
            allowDeselect={false}
            data={DOCUMENT_CATEGORIES}
            value={field.value || null}
            onChange={(value) => field.onChange(value ?? '')}
            error={errors.category?.message}
          />
        )}
      />
      <Controller
        control={control}
        name='file'
        render={({ field }) => (
          <Box className='flex flex-col gap-2'>
            <FileButton onChange={field.onChange} accept={DOCUMENT_ACCEPT}>
              {(props) => (
                <Button
                  {...props}
                  size='lg'
                  variant='light'
                  leftSection={<IconFileUpload size={22} aria-hidden />}
                >
                  {field.value ? 'Zgjidh një tjetër' : 'Zgjidh dokumentin'}
                </Button>
              )}
            </FileButton>
            <Text className='text-base text-default'>
              {field.value ? field.value.name : 'Asnjë dokument i zgjedhur.'}
            </Text>
            <Text className='text-sm text-secondary'>
              PDF, Word, Excel ose foto, deri në {UPLOAD_MAX_MB} MB.
            </Text>
            {errors.file?.message && (
              <Text role='alert' className='text-sm text-danger-fg'>
                {errors.file.message}
              </Text>
            )}
          </Box>
        )}
      />
      <UploadProgress percent={upload.progress} />
    </FormModal>
  );
};

export default DocumentUploadModal;
