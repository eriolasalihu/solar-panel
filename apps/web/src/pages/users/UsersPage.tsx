import { ActionIcon, Box, Button, Menu, Text } from '@mantine/core';
import {
  IconDots,
  IconHelmet,
  IconKey,
  IconPencil,
  IconPlus,
  IconUserCheck,
  IconUserOff,
  IconBriefcase,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useFieldWorkers,
  useUpdateFieldWorker,
  useUpdateUser,
  useUsers,
} from '@/api/queries';
import {
  ConfirmModal,
  DpPageHeader,
  DpTable,
  FilterPills,
  ItemCell,
  PersonAvatar,
  SearchInput,
  StatusPill,
} from '@/components/common';
import { ResetPinModal, WorkerFormModal } from '@/components/terreni';
import { ResetPasswordModal, UserFormModal } from '@/components/users';
import { STOCK_ROLE_LABELS, type StatusLook } from '@/config';
import type { FieldWorker, IAppUser, TableHeader } from '@/interfaces';
import { useAuthStore } from '@/stores';

const ACTIVE: StatusLook = {
  label: 'Aktiv',
  tone: 'success',
  icon: IconUserCheck,
};
const INACTIVE: StatusLook = {
  label: 'Joaktiv',
  tone: 'neutral',
  icon: IconUserOff,
};

/** One line of the list: an office login or a field worker. */
type Row =
  | { kind: 'office'; key: string; active: boolean; user: IAppUser }
  | { kind: 'field'; key: string; active: boolean; worker: FieldWorker };

type Filter = 'ALL' | 'office' | 'field' | 'inactive';

const nameOf = (r: Row) =>
  r.kind === 'office' ? r.user.fullName : r.worker.fullName;

const searchText = (r: Row) =>
  (r.kind === 'office'
    ? [
        r.user.fullName,
        r.user.email,
        r.user.employee?.fullName,
        STOCK_ROLE_LABELS[r.user.role],
      ]
    : [r.worker.fullName, r.worker.phone, r.worker.contractor?.name, 'terren']
  )
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

const isLocked = (w: FieldWorker) =>
  Boolean(w.lockedUntil && new Date(w.lockedUntil) > new Date());

/**
 * "Përdoruesit" (admins only): everyone who logs in, in one place. Office
 * staff (email + password) with their role, which decides their menu and
 * rights, and their person in Company structure; the contractor's field
 * workers (phone + PIN) with their projects. Add, change, give a new
 * password or PIN, deactivate whoever leaves (their history stays).
 */
const UsersPage = () => {
  const me = useAuthStore((s) => s.user);
  const users = useUsers();
  const workers = useFieldWorkers();
  const updateUser = useUpdateUser();
  const updateWorker = useUpdateFieldWorker();

  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  // Dialogs: an office login (undefined user = new), a field worker (null
  // worker = new), a password, a PIN, a deactivation to confirm.
  const [office, setOffice] = useState<{ user?: IAppUser } | null>(null);
  const [field, setField] = useState<{ worker: FieldWorker | null } | null>(
    null,
  );
  const [passwordFor, setPasswordFor] = useState<IAppUser | null>(null);
  const [pinFor, setPinFor] = useState<FieldWorker | null>(null);
  const [deactivating, setDeactivating] = useState<Row | null>(null);

  const rows: Row[] = [
    ...(users.data ?? []).map((user): Row => ({
      kind: 'office',
      key: `u${user.id}`,
      active: user.active,
      user,
    })),
    ...(workers.data ?? []).map((worker): Row => ({
      kind: 'field',
      key: `w${worker.id}`,
      active: worker.active,
      worker,
    })),
  ].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) || nameOf(a).localeCompare(nameOf(b)),
  );

  const inFilter = (r: Row, f: Filter) =>
    f === 'ALL'
      ? r.active
      : f === 'inactive'
        ? !r.active
        : r.active && r.kind === f;
  const term = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) => inFilter(r, filter) && (!term || searchText(r).includes(term)),
  );
  const count = (f: Filter) => rows.filter((r) => inFilter(r, f)).length;

  const setActive = (r: Row, active: boolean) => {
    if (r.kind === 'office') {
      updateUser.mutate(
        { id: r.user.id, active, ...(active ? {} : { confirm: true }) },
        { onSettled: () => setDeactivating(null) },
      );
    } else {
      updateWorker.mutate(
        { id: r.worker.id, active, ...(active ? {} : { confirm: true }) },
        { onSettled: () => setDeactivating(null) },
      );
    }
  };

  const headers: TableHeader<Row>[] = [
    {
      key: 'name',
      label: 'Përdoruesi',
      render: (r) => (
        <ItemCell
          media={
            <PersonAvatar
              person={r.kind === 'office' ? r.user : r.worker}
              size={36}
              withTooltip={false}
            />
          }
          title={nameOf(r)}
          subtitle={r.kind === 'office' ? r.user.email : r.worker.phone}
        />
      ),
    },
    {
      key: 'role',
      label: 'Roli',
      render: (r) =>
        r.kind === 'office' ? (
          <Text className='flex items-center gap-1.5 text-sm text-default'>
            <IconBriefcase size={16} aria-hidden className='text-secondary' />
            {STOCK_ROLE_LABELS[r.user.role]}
          </Text>
        ) : (
          <Text className='flex items-center gap-1.5 text-sm text-default'>
            <IconHelmet size={16} aria-hidden className='text-secondary' />
            Punëtor terreni
          </Text>
        ),
    },
    {
      key: 'who',
      label: 'Personi / projektet',
      render: (r) =>
        r.kind === 'office' ? (
          <Text className='text-sm text-default'>
            {r.user.employee ? (
              <>
                {r.user.employee.fullName}
                <span className='text-secondary'>
                  {' '}
                  · {r.user.employee.role}
                </span>
              </>
            ) : (
              <span className='text-secondary'>Pa person në strukturë</span>
            )}
          </Text>
        ) : (
          <Text className='text-sm text-default'>
            {r.worker.contractor && (
              <span className='text-secondary'>
                {r.worker.contractor.name} ·{' '}
              </span>
            )}
            {r.worker.projects.length > 0
              ? r.worker.projects.map((p) => p.title).join(', ')
              : 'Pa projekt'}
          </Text>
        ),
    },
    {
      key: 'status',
      label: 'Statusi',
      render: (r) => (
        <Box className='flex flex-wrap gap-1'>
          <StatusPill look={r.active ? ACTIVE : INACTIVE} size='sm' />
          {r.kind === 'field' && isLocked(r.worker) && (
            <StatusPill
              look={{ label: 'I bllokuar', tone: 'danger', icon: IconKey }}
              size='sm'
            />
          )}
        </Box>
      ),
    },
  ];

  const actions = (r: Row) => {
    const isMe = r.kind === 'office' && r.user.id === me?.id;
    return (
      <Menu position='bottom-end' withinPortal>
        <Menu.Target>
          <ActionIcon
            size={36}
            variant='subtle'
            color='neutral'
            aria-label={`Veprime për ${nameOf(r)}`}
          >
            <IconDots size={20} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconPencil size={16} />}
            onClick={() =>
              r.kind === 'office'
                ? setOffice({ user: r.user })
                : setField({ worker: r.worker })
            }
          >
            {r.kind === 'office'
              ? 'Ndrysho rolin ose të dhënat'
              : 'Ndrysho projektet ose të dhënat'}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconKey size={16} />}
            onClick={() =>
              r.kind === 'office' ? setPasswordFor(r.user) : setPinFor(r.worker)
            }
          >
            {r.kind === 'office' ? 'Fjalëkalim i ri' : 'PIN i ri'}
          </Menu.Item>
          {!isMe && (
            <Menu.Item
              leftSection={
                r.active ? (
                  <IconUserOff size={16} />
                ) : (
                  <IconUserCheck size={16} />
                )
              }
              color={r.active ? 'danger' : undefined}
              onClick={() =>
                r.active ? setDeactivating(r) : setActive(r, true)
              }
            >
              {r.active ? 'Çaktivizo' : 'Aktivizo'}
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>
    );
  };

  return (
    <>
      <DpPageHeader
        title='Përdoruesit'
        description='Kush hyn në aplikacion dhe çka mund të bëjë. Shtoni dikë, jepini rolin, ose çaktivizojeni kur largohet.'
        action={
          <Menu position='bottom-end' withinPortal>
            <Menu.Target>
              <Button leftSection={<IconPlus size={18} aria-hidden />}>
                Shto përdorues
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconBriefcase size={18} />}
                onClick={() => setOffice({})}
              >
                <Text className='text-sm font-medium'>Punonjës i zyrës</Text>
                <Text className='text-xs text-secondary'>
                  Hyn me email dhe fjalëkalim; ju i jepni rolin.
                </Text>
              </Menu.Item>
              <Menu.Item
                leftSection={<IconHelmet size={18} />}
                onClick={() => setField({ worker: null })}
              >
                <Text className='text-sm font-medium'>Punëtor terreni</Text>
                <Text className='text-xs text-secondary'>
                  Hyn me telefon dhe PIN; sheh vetëm projektet e tij.
                </Text>
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        }
      />

      <Box className='mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <Box className='min-w-0'>
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'Aktivë', count: count('ALL') },
              { value: 'office', label: 'Zyra', count: count('office') },
              { value: 'field', label: 'Terreni', count: count('field') },
              {
                value: 'inactive',
                label: 'Joaktivë',
                count: count('inactive'),
              },
            ]}
          />
        </Box>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: emri, email-i, telefoni…'
          label='Kërko përdoruesin'
          className='w-full sm:w-72'
        />
      </Box>

      <DpTable
        headers={headers}
        data={shown}
        getRowKey={(r) => r.key}
        loading={users.isLoading || workers.isLoading}
        emptyText={
          users.isError || workers.isError
            ? 'Përdoruesit nuk u ngarkuan. Provoni përsëri.'
            : 'Askush këtu. Provoni një filtër tjetër.'
        }
        rowActions={actions}
        minWidth={820}
      />

      <UserFormModal
        opened={office !== null}
        user={office?.user}
        takenEmployeeIds={(users.data ?? []).flatMap((u) =>
          u.employee ? [u.employee.id] : [],
        )}
        onClose={() => setOffice(null)}
      />
      <WorkerFormModal
        opened={field !== null}
        worker={field?.worker ?? null}
        onClose={() => setField(null)}
      />
      <ResetPasswordModal
        user={passwordFor}
        onClose={() => setPasswordFor(null)}
      />
      <ResetPinModal worker={pinFor} onClose={() => setPinFor(null)} />
      <ConfirmModal
        opened={deactivating !== null}
        title={`Çaktivizo ${deactivating ? nameOf(deactivating) : ''}`}
        message={
          deactivating?.kind === 'field'
            ? `${nameOf(deactivating)} nuk do të mund të hyjë më te /terren dhe nuk dërgon raporte. Raportet e tij mbeten. Mund ta aktivizoni përsëri kur të doni.`
            : `${deactivating ? nameOf(deactivating) : ''} nuk do të mund të hyjë më në aplikacion. Gjithçka që ka bërë mbetet me emrin e tij. Mund ta aktivizoni përsëri kur të doni.`
        }
        submitLabel='Po, çaktivizoje'
        loading={updateUser.isPending || updateWorker.isPending}
        onClose={() => setDeactivating(null)}
        onConfirm={() => deactivating && setActive(deactivating, false)}
      />
    </>
  );
};

export default UsersPage;
