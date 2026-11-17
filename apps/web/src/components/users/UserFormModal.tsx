import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Group,
  PasswordInput,
  Radio,
  Select,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { useEffect } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { useCreateUser, useEmployees, useUpdateUser } from '@/api/queries';
import { PasswordStrength } from '@/components/auth';
import { FormModal } from '@/components/common';
import {
  STOCK_ROLE_DESCRIPTIONS,
  STOCK_ROLE_LABELS,
  TERRENI_ROLE_DESCRIPTIONS,
  TERRENI_ROLE_LABELS,
} from '@/config';
import { StockRole, TerreniRole, type IAppUser } from '@/interfaces';
import {
  editUserSchema,
  newUserSchema,
  type NewUserFormValues,
} from '@/schema';

type UserFormModalProps = {
  opened: boolean;
  /** The login being changed; undefined: a new one. */
  user?: IAppUser;
  /** Logins already tied to a person: those people can't be picked again. */
  takenEmployeeIds: number[];
  onClose: () => void;
};

// Most-used first: the team, then the stock manager, then the rest.
const ROLES = [
  StockRole.REQUESTER,
  StockRole.MANAGER,
  StockRole.ADMIN,
  StockRole.VIEWER,
];

const toFormValues = (user?: IAppUser): NewUserFormValues => ({
  fullName: user?.fullName ?? '',
  email: user?.email ?? '',
  role: user?.role ?? StockRole.REQUESTER,
  terreniRole: user?.terreniRole ?? TerreniRole.NONE,
  customsFinance: user?.customsFinance ?? false,
  employeeId: user?.employee ? String(user.employee.id) : '',
  password: '',
  confirmPassword: '',
});

/**
 * An office login in one go: name, email, first password, what they may
 * do (one role for the whole app) and who they are in Company structure.
 * Changing one leaves the password alone ("Fjalëkalim i ri" resets it).
 */
const UserFormModal = ({
  opened,
  user,
  takenEmployeeIds,
  onClose,
}: UserFormModalProps) => {
  const isNew = user === undefined;
  const { data: employees = [] } = useEmployees();
  const create = useCreateUser();
  const update = useUpdateUser();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<NewUserFormValues>({
    // Editing checks the same fields, less the password.
    resolver: zodResolver(
      isNew ? newUserSchema : editUserSchema,
    ) as Resolver<NewUserFormValues>,
    defaultValues: toFormValues(user),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(user));
  }, [opened, user, reset]);

  const people = employees
    .filter(
      (e) => !takenEmployeeIds.includes(e.id) || e.id === user?.employee?.id,
    )
    .map((e) => ({ value: String(e.id), label: `${e.fullName} · ${e.role}` }));

  const name = watch('fullName').trim();
  const role = watch('role');
  const password = watch('password');

  const onSubmit = (v: NewUserFormValues) => {
    const fields = {
      fullName: v.fullName.trim(),
      email: v.email.trim(),
      role: v.role,
      terreniRole: v.terreniRole,
      customsFinance: v.customsFinance,
      employeeId: v.employeeId ? Number(v.employeeId) : null,
    };
    if (isNew) {
      create.mutate(
        { ...fields, password: v.password },
        { onSuccess: onClose },
      );
    } else {
      update.mutate({ id: user.id, ...fields }, { onSuccess: onClose });
    }
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={isNew ? 'Shto punonjës të zyrës' : `Ndrysho: ${user.fullName}`}
      size='lg'
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel={isNew ? 'Shto përdoruesin' : 'Ruaj ndryshimet'}
      loading={create.isPending || update.isPending}
      summary={
        name
          ? `${name} do të jetë «${STOCK_ROLE_LABELS[role]}»${
              isNew ? ' dhe hyn me email-in dhe fjalëkalimin që i jepni.' : '.'
            }`
          : 'Shkruani emrin, email-in dhe zgjidhni rolin.'
      }
    >
      <TextInput
        size='md'
        label='Emri i plotë'
        withAsterisk
        {...register('fullName')}
        error={errors.fullName?.message}
      />
      <TextInput
        size='md'
        label='Email-i'
        description='Me këtë hyn në aplikacion.'
        withAsterisk
        autoComplete='off'
        {...register('email')}
        error={errors.email?.message}
      />
      {isNew && (
        <Group grow align='flex-start'>
          <Box>
            <PasswordInput
              size='md'
              label='Fjalëkalimi i parë'
              description='Tregojani; e ndryshon vetë te Profili.'
              withAsterisk
              autoComplete='new-password'
              leftSection={<IconLock size={18} />}
              {...register('password')}
              error={errors.password?.message}
            />
            {password && <PasswordStrength value={password} />}
          </Box>
          <PasswordInput
            size='md'
            label='Përsërite'
            description='I njëjti fjalëkalim.'
            withAsterisk
            autoComplete='new-password'
            leftSection={<IconLock size={18} />}
            {...register('confirmPassword')}
            error={errors.confirmPassword?.message}
          />
        </Group>
      )}

      <Controller
        control={control}
        name='role'
        render={({ field }) => (
          <Radio.Group
            label='Roli: çka mund të bëjë'
            withAsterisk
            value={field.value}
            onChange={(v) => field.onChange(v)}
          >
            <Box className='mt-2 grid gap-2 sm:grid-cols-2'>
              {ROLES.map((r) => (
                <Radio.Card
                  key={r}
                  value={r}
                  radius='md'
                  className='border border-line p-3 data-[checked]:border-primary data-[checked]:bg-primary-soft'
                >
                  <Group wrap='nowrap' align='flex-start' gap='sm'>
                    <Radio.Indicator mt={2} />
                    <Box>
                      <Text className='text-sm font-semibold text-default'>
                        {STOCK_ROLE_LABELS[r]}
                      </Text>
                      <Text className='text-xs text-secondary'>
                        {STOCK_ROLE_DESCRIPTIONS[r]}
                      </Text>
                    </Box>
                  </Group>
                </Radio.Card>
              ))}
            </Box>
          </Radio.Group>
        )}
      />

      <Controller
        control={control}
        name='terreniRole'
        render={({ field }) => (
          <Select
            size='md'
            label='Roli në Terreni'
            description='Fazat e punës në tokë. Administratorët dhe pronarët kanë gjithçka pavarësisht.'
            allowDeselect={false}
            data={Object.values(TerreniRole).map((r) => ({
              value: r,
              label: TERRENI_ROLE_LABELS[r],
            }))}
            value={field.value}
            onChange={(v) => field.onChange(v ?? TerreniRole.NONE)}
          />
        )}
      />
      <Text className='-mt-2 text-xs text-secondary'>
        {TERRENI_ROLE_DESCRIPTIONS[watch('terreniRole')]}
      </Text>

      <Controller
        control={control}
        name='customsFinance'
        render={({ field }) => (
          <Switch
            size='md'
            label='Financa (Stoku doganor)'
            description='Paguan doganën, shkruan DUD-in, vendos vlerën doganore dhe normat, dhe i sheh shumat. Me rolin «Vetëm shikim» hap vetëm Stokun dhe Profilin.'
            checked={field.value}
            onChange={(e) => field.onChange(e.currentTarget.checked)}
          />
        )}
      />

      <Controller
        control={control}
        name='employeeId'
        render={({ field }) => (
          <Select
            size='md'
            label='Personi në Strukturën e kompanisë (nuk është e detyrueshme)'
            description='Lidhe me personin, që detyrat dhe projektet e tij t’i shfaqen. Nëse nuk është aty, shtojeni te Struktura e kompanisë.'
            searchable
            clearable
            placeholder='Pa person'
            nothingFoundMessage='Nuk u gjet. Shtojeni te Struktura e kompanisë.'
            data={people}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
          />
        )}
      />
    </FormModal>
  );
};

export default UserFormModal;
