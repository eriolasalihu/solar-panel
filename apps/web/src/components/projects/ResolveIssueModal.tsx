import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea } from '@mantine/core';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useResolveProjectIssue } from '@/api/queries';
import { FormModal } from '@/components/common';
import { toneToMantine } from '@/config';
import type { IProjectIssue } from '@/interfaces';
import { resolveIssueSchema, type ResolveIssueFormValues } from '@/schema';

type ResolveIssueModalProps = {
  issue: IProjectIssue | null;
  onClose: () => void;
};

/** "Zgjidhe": asks how the problem was solved, then closes it. */
const ResolveIssueModal = ({ issue, onClose }: ResolveIssueModalProps) => {
  const resolve = useResolveProjectIssue();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResolveIssueFormValues>({
    resolver: zodResolver(resolveIssueSchema),
    defaultValues: { resolution: '' },
  });

  useEffect(() => {
    if (issue) reset({ resolution: '' });
  }, [issue, reset]);

  return (
    <FormModal
      opened={Boolean(issue)}
      onClose={onClose}
      title='Problemi u zgjidh'
      onSubmit={(e) =>
        void handleSubmit(
          (v) =>
            issue &&
            resolve.mutate(
              { id: issue.id, resolution: v.resolution.trim() },
              { onSuccess: onClose },
            ),
        )(e)
      }
      submitLabel='Shëno si të zgjidhur'
      submitColor={toneToMantine('success')}
      summary={issue ? `«${issue.title}» do të shënohet si i zgjidhur.` : ''}
      loading={resolve.isPending}
    >
      <Textarea
        size='md'
        label='Si u zgjidh?'
        placeholder='p.sh. Konektorët erdhën nga depoja dhe u montuan.'
        withAsterisk
        autosize
        minRows={3}
        data-autofocus
        {...register('resolution')}
        error={errors.resolution?.message}
      />
    </FormModal>
  );
};

export default ResolveIssueModal;
