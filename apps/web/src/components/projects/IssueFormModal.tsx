import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useCreateProjectIssue } from '@/api/queries';
import { FormModal } from '@/components/common';
import { PROJECT_ACTIONS, toneToMantine } from '@/config';
import { projectIssueSchema, type ProjectIssueFormValues } from '@/schema';
import { emptyToNull } from '@/utils';

type IssueFormModalProps = {
  projectId: number;
  opened: boolean;
  onClose: () => void;
};

const EMPTY: ProjectIssueFormValues = { title: '', detail: '' };

/** "Shëno problem": something that went wrong and must be fixed. */
const IssueFormModal = ({
  projectId,
  opened,
  onClose,
}: IssueFormModalProps) => {
  const create = useCreateProjectIssue();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectIssueFormValues>({
    resolver: zodResolver(projectIssueSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (opened) reset(EMPTY);
  }, [opened, reset]);

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={PROJECT_ACTIONS.addIssue}
      onSubmit={(e) =>
        void handleSubmit((v) =>
          create.mutate(
            {
              projectId,
              title: v.title.trim(),
              detail: emptyToNull(v.detail),
            },
            { onSuccess: onClose },
          ),
        )(e)
      }
      submitLabel={PROJECT_ACTIONS.addIssue}
      submitColor={toneToMantine('danger')}
      loading={create.isPending}
    >
      <TextInput
        size='md'
        label='Çka nuk shkon?'
        placeholder='p.sh. Mungojnë 4 konektorë MC4'
        withAsterisk
        data-autofocus
        {...register('title')}
        error={errors.title?.message}
      />
      <Textarea
        size='md'
        label='Më shumë hollësi (nuk është e detyrueshme)'
        autosize
        minRows={3}
        {...register('detail')}
        error={errors.detail?.message}
      />
    </FormModal>
  );
};

export default IssueFormModal;
