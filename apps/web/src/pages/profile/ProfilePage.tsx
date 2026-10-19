import { zodResolver } from '@hookform/resolvers/zod';
import {
  Avatar,
  Box,
  Button,
  Group,
  PasswordInput,
  SegmentedControl,
  Select,
  Skeleton,
  Text,
  TextInput,
  useMantineColorScheme,
} from '@mantine/core';
import {
  IconArrowRight,
  IconAt,
  IconBriefcase,
  IconCalendar,
  IconDeviceDesktop,
  IconLock,
  IconLogout,
  IconMoon,
  IconPackages,
  IconShieldCheck,
  IconSun,
  IconUser,
  IconUserCircle,
  type Icon,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  useChangePassword,
  useEmployees,
  useMe,
  useProjects,
  useUpdateProfile,
} from '@/api/queries';
import { PasswordStrength } from '@/components/auth';
import { Callout, Card, DpPageHeader } from '@/components/common';
import { STOCK_ROLE_LABELS } from '@/config';
import { ProjectStatus, type IAuthUser } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from '@/schema';
import { useAuthStore } from '@/stores';
import { formatDate, initials } from '@/utils';

/** One fact in the person card: an icon, a small label, the value. */
const Fact = ({
  icon: FactIcon,
  label,
  children,
}: {
  icon: Icon;
  label: string;
  children: ReactNode;
}) => (
  <Box component='li' className='flex items-start gap-3'>
    <span className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-secondary'>
      <FactIcon size={16} aria-hidden />
    </span>
    <Box className='min-w-0'>
      <Text className='text-xs text-tertiary'>{label}</Text>
      <Text
        component='div'
        className='truncate text-sm font-medium text-default'
      >
        {children}
      </Text>
    </Box>
  </Box>
);

/**
 * The person card on the left: a soft cover, the avatar, the name with
 * the role in the company, the few facts that matter (email, since when,
 * stock access), what they lead and the way to it.
 */
const ProfileCard = ({ user }: { user: IAuthUser }) => {
  const { data: projects = [] } = useProjects();
  const mine = user.employee
    ? projects.filter((p) => p.manager?.id === user.employee?.id)
    : [];
  const active = mine.filter((p) => p.status !== ProjectStatus.DONE);
  const late = active.filter((p) => p.status === ProjectStatus.LATE).length;

  return (
    <Card padding='none' className='overflow-hidden'>
      <Box
        aria-hidden
        className='keep-colors h-24 bg-[radial-gradient(90%_140%_at_100%_0%,rgb(var(--c-accent)/0.55)_0%,transparent_55%),linear-gradient(135deg,rgb(var(--c-navy))_0%,rgb(var(--c-primary))_140%)]'
      />
      <Box className='flex flex-col items-center px-5 pb-5 text-center'>
        <Avatar
          size={92}
          radius={999}
          variant='filled'
          color='brand'
          className='-mt-12 border-4 border-surface text-2xl font-semibold shadow-card'
        >
          {initials(user.fullName)}
        </Avatar>
        <Text
          component='h2'
          className='mt-3 text-xl font-semibold leading-tight tracking-tightest text-default'
        >
          {user.fullName}
        </Text>
        <Text className='text-sm text-secondary'>
          {user.employee?.role ?? 'Pa rol në kompani'}
        </Text>

        {user.employee && (
          <Box className='mt-4 grid w-full grid-cols-2 gap-2'>
            <Box className='rounded-2xl bg-surface-muted/70 px-3 py-2.5 ring-1 ring-line/50'>
              <Text className='text-xl font-semibold tabular-nums text-default'>
                {active.length}
              </Text>
              <Text className='text-xs text-secondary'>projekte aktive</Text>
            </Box>
            <Box className='rounded-2xl bg-surface-muted/70 px-3 py-2.5 ring-1 ring-line/50'>
              <Text
                className={
                  late > 0
                    ? 'text-xl font-semibold tabular-nums text-danger-fg'
                    : 'text-xl font-semibold tabular-nums text-default'
                }
              >
                {late}
              </Text>
              <Text className='text-xs text-secondary'>me vonesë</Text>
            </Box>
          </Box>
        )}
      </Box>

      <Box
        component='ul'
        className='flex flex-col gap-3 border-t border-line px-5 py-4'
      >
        <Fact icon={IconAt} label='Email-i'>
          {user.email}
        </Fact>
        <Fact icon={IconCalendar} label='Anëtar që nga'>
          {formatDate(user.createdAt, 'd MMMM yyyy')}
        </Fact>
        {user.stockRole && (
          <Fact icon={IconPackages} label='Qasja në stok'>
            {STOCK_ROLE_LABELS[user.stockRole]}
          </Fact>
        )}
      </Box>

      {user.employee && (
        <Box className='border-t border-line p-3'>
          <Button
            component={Link}
            to={`${ROUTE_PATHS.PROJECTS}?tab=board&pergjegjesi=${user.employee.id}`}
            variant='subtle'
            fullWidth
            justify='space-between'
            rightSection={<IconArrowRight size={16} aria-hidden />}
          >
            Projektet e mia
          </Button>
        </Box>
      )}
    </Card>
  );
};

/**
 * A settings block: the title and a sentence on the left (a third), the
 * fields on the right; stacked on a phone.
 */
const Section = ({
  icon: SectionIcon,
  title,
  description,
  children,
}: {
  icon: Icon;
  title: string;
  description: string;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <Card component='section' aria-labelledby={id}>
      <Box className='grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8'>
        <Box>
          <span className='mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary-fg'>
            <SectionIcon size={20} aria-hidden />
          </span>
          <Text
            component='h3'
            id={id}
            className='text-base font-semibold text-default'
          >
            {title}
          </Text>
          <Text className='mt-1 text-sm text-secondary'>{description}</Text>
        </Box>
        <Box className='min-w-0'>{children}</Box>
      </Box>
    </Card>
  );
};

/** Light, dark, or the device's own choice. */
const AppearanceForm = () => {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const option = (icon: ReactNode, label: string) => (
    <Box className='flex items-center justify-center gap-1.5'>
      {icon}
      {label}
    </Box>
  );
  return (
    <SegmentedControl
      fullWidth
      size='md'
      aria-label='Pamja'
      value={colorScheme}
      onChange={(v) => setColorScheme(v as 'light' | 'dark' | 'auto')}
      data={[
        { value: 'light', label: option(<IconSun size={16} />, 'E çelët') },
        { value: 'dark', label: option(<IconMoon size={16} />, 'E errët') },
        {
          value: 'auto',
          label: option(<IconDeviceDesktop size={16} />, 'Si pajisja'),
        },
      ]}
    />
  );
};

/** Leaving: the session and every cached answer go. */
const LogoutRow = () => {
  const clearSession = useAuthStore((st) => st.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return (
    <Box className='mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between'>
      <Box>
        <Text className='text-sm font-medium text-default'>
          Dil nga llogaria
        </Text>
        <Text className='text-xs text-secondary'>
          Në këtë pajisje. Të dhënat mbeten të ruajtura.
        </Text>
      </Box>
      <Button
        variant='default'
        color='danger'
        leftSection={<IconLogout size={16} aria-hidden />}
        onClick={() => {
          clearSession();
          queryClient.clear();
          void navigate(ROUTE_PATHS.LOGIN, { replace: true });
        }}
        className='text-danger-fg'
      >
        Dil
      </Button>
    </Box>
  );
};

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
      <Box className='grid gap-4 lg:grid-cols-2'>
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
      </Box>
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
      label='Personi juaj në strukturë'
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
    <Box className='flex flex-col gap-5'>
      <DpPageHeader
        title='Profili'
        description='Të dhënat tuaja, lidhja me kompaninë, siguria dhe pamja.'
      />
      <Box className='grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]'>
        <Box className='lg:sticky lg:top-[90px]'>
          <ProfileCard user={user} />
        </Box>
        <Box className='flex min-w-0 flex-col gap-5'>
          <Section
            icon={IconUserCircle}
            title='Të dhënat personale'
            description='Emri juaj dhe email-i me të cilin hyni.'
          >
            <PersonalDetailsForm user={user} />
          </Section>
          <Section
            icon={IconBriefcase}
            title='Ju në kompani'
            description='Lidh llogarinë me personin tuaj, që detyrat dhe projektet të shfaqen si tuajat.'
          >
            <CompanyLinkForm user={user} />
          </Section>
          <Section
            icon={IconShieldCheck}
            title='Siguria'
            description='Përdorni të paktën 8 karaktere, me një shkronjë dhe një numër.'
          >
            <ChangePasswordForm />
            <LogoutRow />
          </Section>
          <Section
            icon={IconSun}
            title='Pamja'
            description='E çelët, e errët, ose siç e ka pajisja juaj.'
          >
            <AppearanceForm />
          </Section>
        </Box>
      </Box>
    </Box>
  );
};

export default ProfilePage;
