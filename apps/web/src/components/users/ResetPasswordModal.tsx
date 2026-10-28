import { zodResolver } from '@hookform/resolvers/zod';
import { Box, PasswordInput } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useResetUserPassword } from '@/api/queries';
import { PasswordStrength } from '@/components/auth';
import { FormModal } from '@/components/common';
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/schema';

const EMPTY = { newPassword: '', confirmPassword: '' };

/**
 * An admin's way back in for someone who forgot their password: set a new
 * one here, tell them, and they change it in Profili.
 */
const ResetPasswordModal = ({
  user,
  onClose,
}: {
  /** Whose password; null keeps it closed. */
  user: { id: number; fullName: string } | null;
  onClose: () => void;
}) => {
  const reset = useResetUserPassword();
  const {
    register,
    handleSubmit,
    watch,
    reset: clearForm,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: EMPTY,
  });
  const password = watch('newPassword');

  useEffect(() => {
    if (user) clearForm(EMPTY);
  }, [user, clearForm]);

  const save = ({ newPassword }: ResetPasswordFormValues) =>
    user &&
    reset.mutate(
      { id: user.id, newPassword, fullName: user.fullName },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={user !== null}
      onClose={onClose}
      title={`Fjalëkalim i ri për ${user?.fullName ?? ''}`}
      size='md'
      onSubmit={(e) => void handleSubmit(save)(e)}
      submitLabel='Ruaje fjalëkalimin'
      loading={reset.isPending}
      summary={`${user?.fullName ?? ''} do të hyjë me këtë fjalëkalim; i vjetri nuk punon më. Tregojani, dhe le ta ndryshojë te Profili.`}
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
  );
};

export default ResetPasswordModal;
