import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, PasswordInput } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconKey, IconLock } from '@tabler/icons-react';
import { useForm } from 'react-hook-form';
import { useResetUserPassword } from '@/api/queries';
import { PasswordStrength } from '@/components/auth';
import { FormModal } from '@/components/common';
import type { IStockUser } from '@/interfaces';
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/schema';

/**
 * An admin's way back in for someone who forgot their password: set a new
 * one here, tell them, and they change it in Profili.
 */
const ResetPasswordButton = ({ user }: { user: IStockUser }) => {
  const [opened, modal] = useDisclosure(false);
  const reset = useResetUserPassword();

  const {
    register,
    handleSubmit,
    watch,
    reset: clearForm,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });
  const password = watch('newPassword');

  const close = () => {
    modal.close();
    clearForm();
  };

  const save = ({ newPassword }: ResetPasswordFormValues) =>
    reset.mutate(
      { id: user.id, newPassword, fullName: user.fullName },
      { onSuccess: close },
    );

  return (
    <>
      <Button
        size='sm'
        variant='default'
        leftSection={<IconKey size={16} />}
        onClick={modal.open}
      >
        Fjalëkalim i ri
      </Button>
      <FormModal
        opened={opened}
        onClose={close}
        title={`Fjalëkalim i ri për ${user.fullName}`}
        size='md'
        onSubmit={(e) => void handleSubmit(save)(e)}
        submitLabel='Ruaje fjalëkalimin'
        loading={reset.isPending}
        summary={`${user.fullName} do të hyjë me këtë fjalëkalim; i vjetri nuk punon më. Tregojani, dhe le ta ndryshojë te Profili.`}
      >
        <Box>
          <PasswordInput
            label='Fjalëkalimi i ri'
            autoComplete='new-password'
            size='md'
            leftSection={<IconLock size={18} />}
            {...register('newPassword')}
            error={errors.newPassword?.message}
          />
          {password && <PasswordStrength value={password} />}
        </Box>
        <PasswordInput
          label='Konfirmo fjalëkalimin'
          autoComplete='new-password'
          size='md'
          leftSection={<IconLock size={18} />}
          {...register('confirmPassword')}
          error={errors.confirmPassword?.message}
        />
      </FormModal>
    </>
  );
};

export default ResetPasswordButton;
