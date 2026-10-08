import { zodResolver } from '@hookform/resolvers/zod';
import {
  Avatar,
  Box,
  Button,
  Group,
  PasswordInput,
  Select,
  Skeleton,
  Text,
  TextInput,
} from '@mantine/core';
import { IconAt, IconCalendar, IconLock, IconUser } from '@tabler/icons-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import {
  useChangePassword,
  useEmployees,
  useMe,
  useUpdateProfile,
} from '@/api/queries';
import { PasswordStrength } from '@/components/auth';
import { Callout, Card, Panel, TagPill } from '@/components/common';
import type { IAuthUser } from '@/interfaces';
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from '@/schema';
import { useAuthStore } from '@/stores';
import { formatDate, initials } from '@/utils';

const ProfileHeader = ({ user }: { user: IAuthUser }) => (
  <Card padding='none' className='overflow-hidden'>
    {/* A navy sky with the sun rising, as a thin banner. */}
    <Box
      aria-hidden
      className='keep-colors relative h-24 bg-[radial-gradient(120%_160%_at_85%_0%,rgb(var(--c-accent)/0.45)_0%,rgb(var(--c-navy))_45%)] sm:h-28'
    >
      <div className='absolute -top-10 right-10 h-32 w-32 rounded-full bg-primary/30 blur-2xl' />
    </Box>
    <Box className='flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-6 sm:pb-6'>
      <Avatar
        size={88}
        radius={999}
        variant='filled'
        color='brand'
        className='-mt-11 border-4 border-surface text-2xl font-semibold shadow-lg'
      >
        {initials(user.fullName)}
      </Avatar>
      <Box className='min-w-0 flex-1'>
        <Text
          component='h1'
          className='truncate text-xl font-semibold text-default sm:text-2xl'
        >
          {user.fullName}
        </Text>
        <Text className='truncate text-sm text-secondary'>{user.email}</Text>
      </Box>
      <Box className='self-start sm:self-auto'>
        <TagPill
          size='md'
          icon={IconCalendar}
          label={`Anëtar që nga ${formatDate(user.createdAt, 'MMMM yyyy')}`}
        />
      </Box>
    </Box>
  </Card>
);

const PersonalDetailsForm = ({ user }: { user: IAuthUser }) => {
  const updateProfile = useUpdateProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user.fullName, email: user.email },
  });

  // After a save, the saved values become the new "unchanged" state.
  useEffect(() => {
    reset({ fullName: user.fullName, email: user.email });
  }, [user.fullName, user.email, reset]);

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit((v) => updateProfile.mutate(v))(e)}
      className='flex flex-col gap-4'
    >
      <TextInput
        label='Emri i plotë'
        autoComplete='name'
        leftSection={<IconUser size={18} />}
        {...register('fullName')}
        error={errors.fullName?.message}
      />
      <TextInput
        label='Email-i'
        type='email'
        autoComplete='email'
        description='Me këtë adresë hyni në llogari.'
        leftSection={<IconAt size={18} />}
        {...register('email')}
        error={errors.email?.message}
      />
      <Group justify='flex-end' gap='sm'>
        <Button
          variant='default'
          disabled={!isDirty || updateProfile.isPending}
          onClick={() => reset()}
        >
          Anulo
        </Button>
        <Button
          type='submit'
          disabled={!isDirty}
          loading={updateProfile.isPending}
        >
          Ruaj ndryshimet
        </Button>
      </Group>
    </form>
  );
};

/** Links this login to a person in Company structure ("This is me"). */
const CompanyLinkForm = ({ user }: { user: IAuthUser }) => {
  const { data: employees = [] } = useEmployees();
  const updateProfile = useUpdateProfile();
  return (
    <Select
      label='Ju në strukturën e kompanisë'
      description='Lidh llogarinë me personin tuaj, që detyrat dhe projektet të shfaqen si tuajat.'
      placeholder='E palidhur'
      clearable
      data={employees.map((e) => ({
        value: String(e.id),
        label: `${e.fullName} · ${e.role}`,
      }))}
      value={user.employee ? String(user.employee.id) : null}
      onChange={(v) =>
        updateProfile.mutate({ employeeId: v ? Number(v) : null })
      }
      disabled={updateProfile.isPending}
    />
  );
};

const EMPTY_PASSWORDS: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

const ChangePasswordForm = () => {
  const changePassword = useChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY_PASSWORDS,
  });

  const newPassword = watch('newPassword');

  const onSubmit = ({
    currentPassword,
    newPassword: next,
  }: ChangePasswordFormValues) =>
    changePassword.mutate(
      { currentPassword, newPassword: next },
      // Don't leave passwords sitting in the form after a change.
      { onSuccess: () => reset(EMPTY_PASSWORDS) },
    );

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      className='flex flex-col gap-4'
    >
      <PasswordInput
        label='Fjalëkalimi aktual'
        autoComplete='current-password'
        leftSection={<IconLock size={18} />}
        {...register('currentPassword')}
        error={errors.currentPassword?.message}
      />
      <Box>
        <PasswordInput
          label='Fjalëkalimi i ri'
          autoComplete='new-password'
          leftSection={<IconLock size={18} />}
          {...register('newPassword')}
          error={errors.newPassword?.message}
        />
        {newPassword && <PasswordStrength value={newPassword} />}
      </Box>
      <PasswordInput
        label='Konfirmo fjalëkalimin e ri'
        autoComplete='new-password'
        leftSection={<IconLock size={18} />}
        {...register('confirmPassword')}
        error={errors.confirmPassword?.message}
      />
      <Group justify='flex-end'>
        <Button type='submit' loading={changePassword.isPending}>
          Përditëso fjalëkalimin
        </Button>
      </Group>
    </form>
  );
};

const ProfilePage = () => {
  const storedUser = useAuthStore((s) => s.user);
  const { data: user, isLoading, isError } = useMe();

  if (isLoading) {
    return (
      <Box className='flex flex-col gap-6'>
        <Skeleton height={200} radius='lg' />
        <Box className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
          <Skeleton height={300} radius='lg' />
          <Skeleton height={300} radius='lg' />
        </Box>
      </Box>
    );
  }

  if (isError || !user) {
    return (
      <Callout tone='danger' role='alert' title='Profili nuk u ngarkua'>
        {storedUser
          ? 'Kontrolloni që nestjs-api është në punë, pastaj rifreskoni.'
          : 'Hyni për të parë profilin tuaj.'}
      </Callout>
    );
  }

  return (
    <Box className='flex flex-col gap-6'>
      <ProfileHeader user={user} />
      <Box className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <Panel
          title='Të dhënat personale'
          description='Emri juaj dhe email-i me të cilin hyni.'
        >
          <PersonalDetailsForm user={user} />
          <Box className='mt-6 border-t border-line pt-5'>
            <CompanyLinkForm user={user} />
          </Box>
        </Panel>
        <Panel
          title='Fjalëkalimi'
          description='Përdorni të paktën 8 karaktere, me një shkronjë dhe një numër.'
        >
          <ChangePasswordForm />
        </Panel>
      </Box>
    </Box>
  );
};

export default ProfilePage;
