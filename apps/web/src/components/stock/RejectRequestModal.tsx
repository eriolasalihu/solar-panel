import { zodResolver } from '@hookform/resolvers/zod';
import { Text, Textarea } from '@mantine/core';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRejectStockRequest } from '@/api/queries';
import { toneToMantine } from '@/config';
import type { IStockRequest } from '@/interfaces';
import { rejectRequestSchema, type RejectRequestFormValues } from '@/schema';
import { requestSentence } from '@/utils';
import { FormModal } from '@/components/common';

type RejectRequestModalProps = {
  /** The request being rejected; null keeps the modal closed. */
  request: IStockRequest | null;
  onClose: () => void;
};

// A rejection always carries a reason; the requester is notified with it.
const RejectRequestModal = ({ request, onClose }: RejectRequestModalProps) => {
  const reject = useRejectStockRequest();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RejectRequestFormValues>({
    resolver: zodResolver(rejectRequestSchema),
    defaultValues: { reason: '' },
  });

  useEffect(() => {
    if (request) reset({ reason: '' });
  }, [request, reset]);

  const onSubmit = ({ reason }: RejectRequestFormValues) =>
    request &&
    reject.mutate(
      { id: request.id, reason: reason.trim() },
      { onSuccess: onClose },
    );

  const name = request?.requestedBy.fullName ?? '';

  return (
    <FormModal
      opened={Boolean(request)}
      onClose={onClose}
      title='Refuzo kërkesën'
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Po, refuzoje kërkesën'
      submitColor={toneToMantine('danger')}
      cancelLabel='Jo, kthehu'
      summary={`Kërkesa do të refuzohet dhe ${name} do ta marrë arsyen tuaj. Kjo nuk kthehet mbrapsht.`}
      loading={reject.isPending}
    >
      {request && (
        <Text className='text-lg text-default'>
          {requestSentence(request)}.
        </Text>
      )}
      <Textarea
        size='md'
        label='Pse e refuzoni?'
        description={`Kjo arsye i dërgohet ${name}.`}
        withAsterisk
        autosize
        minRows={3}
        data-autofocus
        {...register('reason')}
        error={errors.reason?.message}
      />
    </FormModal>
  );
};

export default RejectRequestModal;
