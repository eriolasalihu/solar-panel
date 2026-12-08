import { zodResolver } from '@hookform/resolvers/zod';
import {
  Avatar,
  Box,
  Button,
  Group,
  PasswordInput,
  Select,
  Skeleton,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconArrowRight,
  IconAt,
  IconBriefcase,
  IconBuilding,
  IconCalendar,
  IconCircleCheck,
  IconLock,
  IconPackages,
  IconShieldCheck,
  IconUser,
  IconUserCircle,
  type Icon,
} from '@tabler/icons-react';
import { useEffect, useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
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
import { useEmployeeProfileMe } from '@/features/employee-profile/queries';
import { profilePath } from '@/features/employee-profile/routes';
import { OWNER_ROLE, STOCK_ROLE_LABELS } from '@/config';
import { useRoles } from '@/hooks';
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

/** A small fact chip in the header: icon, label, value. */
const Chip = ({
  icon: ChipIcon,
  label,
  children,
}: {
  icon: Icon;
  label: string;
  children: ReactNode;
}) => (
  <Box className='flex min-w-0 items-center gap-2.5 rounded-2xl bg-surface-muted/70 px-3 py-2 ring-1 ring-line/60'>
    <ChipIcon size={16} aria-hidden className='shrink-0 text-secondary' />
    <Box className='min-w-0'>
      <Text className='text-[11px] font-medium uppercase tracking-wide text-tertiary'>
        {label}
      </Text>
      <Text className='truncate text-sm font-medium text-default'>
        {children}
      </Text>
    </Box>
  </Box>
);

/**
 * The header card: a soft cover, the avatar, the name and the role in the
 * company, then the facts that matter as chips (email, since when, stock
 * access, the person in Company structure). People who lead projects also
 * see how many are active or late, with the way to them.
 */
/**
 * Llogaria → Profili opens the employee profile of the signed-in person
 * (PROFILI-SPEC 4.1), once EMPLOYEE_PROFILE is on and a person is linked.
 * The account (name, password) stays on this page.
 */
const OwnEmployeeProfileLink = () => {
  const { on, me } = useEmployeeProfileMe();
  if (!on || !me.employeeId) return null;
  return (
    <Card padding='sm'>
      <Box className='flex flex-wrap items-center justify-between gap-3'>
        <Box>
          <Text className='font-semibold text-default'>
            Profili juaj i punonjësit
          </Text>
          <Text className='text-sm text-secondary'>
            Kontrata, të dhënat personale dhe dokumentet tuaja.
          </Text>
        </Box>
        <Button
          component={Link}
          to={profilePath(me.employeeId)}
          color='navy'
          rightSection={<IconArrowRight size={16} aria-hidden />}
        >
          Hap profilin
        </Button>
      </Box>
    </Card>
  );
};

const ProfileHero = ({ user }: { user: IAuthUser }) => {
  // Only people who can lead projects: the stock manager leads none, and
  // a login without an employee record has nothing to match.
  const { isLogistics } = useRoles();
  const leads = user.employee !== null && !isLogistics;
  const { data: projects = [] } = useProjects({}, leads);
  const mine = leads
    ? projects.filter((p) => p.manager?.id === user.employee?.id)
    : [];
  const active = mine.filter((p) => p.status !== ProjectStatus.DONE);
  const late = active.filter((p) => p.status === ProjectStatus.LATE).length;

  return (
    <Card padding='none' className='overflow-hidden'>
      <Box
        aria-hidden
        className='keep-colors h-28 bg-[radial-gradient(90%_140%_at_100%_0%,rgb(var(--c-accent)/0.55)_0%,transparent_55%),linear-gradient(135deg,rgb(var(--c-navy))_0%,rgb(var(--c-primary))_140%)]'
      />
      <Box className='px-5 pb-5 sm:px-6'>
        <Box className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
          <Box className='flex items-end gap-4'>
            <Avatar
              size={96}
              radius={999}
              variant='filled'
              color='brand'
              className='-mt-12 shrink-0 border-4 border-surface text-2xl font-semibold shadow-card'
            >
              {initials(user.fullName)}
            </Avatar>
            <Box className='min-w-0 pb-1'>
              <Text
                component='h2'
                className='truncate text-2xl font-semibold leading-tight tracking-tightest text-default'
              >
                {user.fullName}
              </Text>
              <Text className='text-sm text-secondary'>
                {user.employee?.role ?? 'Pa rol në kompani'}
              </Text>
            </Box>
          </Box>
          {active.length > 0 && (
            <Button
              component={Link}
              to={`${ROUTE_PATHS.PROJECTS}?tab=board&pergjegjesi=${user.employee!.id}`}
              variant='light'
              radius='xl'
              rightSection={<IconArrowRight size={16} aria-hidden />}
            >
              {active.length} projekte aktive
              {late > 0 ? ` · ${late} me vonesë` : ''}
            </Button>
          )}
        </Box>

        <Box className='mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4'>
          <Chip icon={IconAt} label='Email-i'>
            {user.email}
          </Chip>
          <Chip icon={IconBuilding} label='Në kompani'>
            {user.employee
              ? `${user.employee.fullName} · ${user.employee.role}`
              : 'E palidhur'}
          </Chip>
          {user.stockRole && (
            <Chip icon={IconPackages} label='Qasja në stok'>
              {STOCK_ROLE_LABELS[user.stockRole]}
            </Chip>
          )}
          <Chip icon={IconCalendar} label='Anëtar që nga'>
            {formatDate(user.createdAt, 'd MMMM yyyy')}
          </Chip>
        </Box>
      </Box>
    </Card>
  );
};

/**
 * A settings card: an icon, the title and one sentence on top, the
 * fields under it.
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
      <Box className='mb-5 flex items-start gap-3'>
        <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-fg'>
          <SectionIcon size={20} aria-hidden />
        </span>
        <Box>
          <Text
            component='h3'
            id={id}
            className='text-base font-semibold text-default'
          >
            {title}
          </Text>
          <Text className='text-sm text-secondary'>{description}</Text>
        </Box>
      </Box>
      {children}
    </Card>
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
      {/* Both fields line up: the email's hint goes under its box. */}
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
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          leftSection={<IconAt size={18} />}
          {...register('email')}
          error={errors.email?.message}
        />
      </Box>
      {/* The buttons show only once something changed, with a word on
          what is waiting; otherwise a quiet "saved". */}
      {isDirty ? (
        <Box className='flex flex-col gap-3 rounded-2xl bg-primary-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between'>
          <Text className='text-sm font-medium text-primary-fg'>
            Keni ndryshime që nuk janë ruajtur.
          </Text>
          <Group gap='sm'>
            <Button
              variant='default'
              radius='xl'
              disabled={updateProfile.isPending}
              onClick={() => reset()}
            >
              Anulo
            </Button>
            <Button type='submit' radius='xl' loading={updateProfile.isPending}>
              Ruaj ndryshimet
            </Button>
          </Group>
        </Box>
      ) : (
        <Text className='flex items-center gap-1.5 text-xs text-tertiary'>
          <IconCircleCheck size={14} aria-hidden />
          Të dhënat janë të ruajtura.
        </Text>
      )}
    </form>
  );
};

/**
 * Who this login is in Company structure. Once linked it is shown, not
 * changed: only an admin moves it (the API refuses the rest). A login not
 * linked yet picks itself; owners are linked by an admin.
 */
const CompanyLinkForm = ({ user }: { user: IAuthUser }) => {
  const { data: employees = [] } = useEmployees();
  const updateProfile = useUpdateProfile();
  const { isAdmin } = useRoles();

  if (user.employee && !isAdmin) {
    return (
      <Box className='flex items-center gap-3 rounded-2xl bg-surface-muted/70 px-4 py-3 ring-1 ring-line/60'>
        <Avatar size={36} radius={999} color='brand'>
          {initials(user.employee.fullName)}
        </Avatar>
        <Box className='min-w-0 flex-1'>
          <Text className='truncate text-sm font-semibold text-default'>
            {user.employee.fullName}
          </Text>
          <Text className='text-xs text-secondary'>{user.employee.role}</Text>
        </Box>
        <Text className='hidden text-xs text-tertiary sm:block'>
          Për ndryshim, pyesni administratorin.
        </Text>
      </Box>
    );
  }

  return (
    <Select
      label='Personi juaj në strukturë'
      placeholder='Zgjidhni veten'
      clearable={isAdmin}
      data={employees
        .filter((e) => isAdmin || e.role !== OWNER_ROLE)
        .map((e) => ({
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
      <Box className='grid gap-4 lg:grid-cols-2'>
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
      </Box>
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
      <DpPageHeader title='Profili' />
      <ProfileHero user={user} />
      <OwnEmployeeProfileLink />
      <Tabs defaultValue='details' keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab
            value='details'
            leftSection={<IconUserCircle size={16} aria-hidden />}
          >
            Të dhënat
          </Tabs.Tab>
          <Tabs.Tab
            value='security'
            leftSection={<IconShieldCheck size={16} aria-hidden />}
          >
            Siguria
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value='details' pt='md'>
          <Box className='grid items-start gap-5 xl:grid-cols-2'>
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
              description='Personi juaj në strukturë: prej tij varen detyrat dhe çka shihni.'
            >
              <CompanyLinkForm user={user} />
            </Section>
          </Box>
        </Tabs.Panel>

        <Tabs.Panel value='security' pt='md'>
          <Box className='flex flex-col gap-5'>
            <Section
              icon={IconShieldCheck}
              title='Ndrysho fjalëkalimin'
              description='Të paktën 8 karaktere, me një shkronjë dhe një numër.'
            >
              <ChangePasswordForm />
            </Section>
          </Box>
        </Tabs.Panel>
      </Tabs>
    </Box>
  );
};

export default ProfilePage;
