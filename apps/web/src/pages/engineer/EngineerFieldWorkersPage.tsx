import { Box, Button, Menu, ActionIcon, Text } from '@mantine/core';
import {
  IconArrowLeft,
  IconDots,
  IconKey,
  IconPencil,
  IconPlus,
  IconUserCheck,
  IconUserOff,
  IconUsersGroup,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFieldWorkers, useUpdateFieldWorker } from '@/api/queries';
import {
  Card,
  ConfirmModal,
  DpPageHeader,
  EmptyState,
  LoadState,
  PersonAvatar,
  StatusPill,
  TagPill,
} from '@/components/common';
import { ResetPinModal, WorkerFormModal } from '@/components/terreni';
import { ENGINEER_BUTTON, FIELD_TEXT, type StatusLook } from '@/config';
import type { FieldWorker } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatDayLabel } from '@/utils';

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

const isLocked = (w: FieldWorker) =>
  Boolean(w.lockedUntil && new Date(w.lockedUntil) > new Date());

// "Punëtorët e terrenit": the contractor's people who report from the
// field with phone + PIN — add one, change his projects, give a new PIN,
// deactivate.
const EngineerFieldWorkersPage = () => {
  const { data: workers = [], isLoading, isError } = useFieldWorkers();
  const update = useUpdateFieldWorker();
  const [editing, setEditing] = useState<FieldWorker | null>(null);
  const [adding, setAdding] = useState(false);
  const [pinFor, setPinFor] = useState<FieldWorker | null>(null);
  // Deactivating locks him out of /terren at once: asked first (the server
  // wants confirm: true). Activating again needs no question.
  const [deactivating, setDeactivating] = useState<FieldWorker | null>(null);

  const sorted = [...workers].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      a.fullName.localeCompare(b.fullName),
  );

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.ENGINEER_FIELD}
        size='md'
        mih={44}
        variant='subtle'
        className='-ml-3 mb-2'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
        {...ENGINEER_BUTTON.inkText}
      >
        Terreni
      </Button>
      <DpPageHeader
        title='Punëtorët e terrenit'
        description='Hyjnë te /terren me numrin e telefonit dhe PIN-in.'
        action={
          <Button
            size='lg'
            leftSection={<IconPlus size={20} aria-hidden />}
            onClick={() => setAdding(true)}
            {...ENGINEER_BUTTON.ink}
          >
            Shto punëtor
          </Button>
        }
        className='mb-6'
      />
      <LoadState
        loading={isLoading}
        error={isError ? FIELD_TEXT.loadError : null}
        empty={
          workers.length === 0 && (
            <EmptyState icon={IconUsersGroup} title='Ende pa punëtorë'>
              Shto shefin e kantierit të kontraktorit, që të raportojë nga
              terreni me telefon.
            </EmptyState>
          )
        }
        rows={3}
      >
        <Box component='ul' className='flex flex-col gap-3'>
          {sorted.map((w) => (
            <li key={w.id}>
              <Card
                className={`flex flex-col gap-3 ${w.active ? '' : 'opacity-80'}`}
              >
                <Box className='flex items-start gap-3'>
                  <PersonAvatar person={w} size={44} withTooltip={false} />
                  <Box className='min-w-0 flex-1'>
                    <Text className='text-lg font-bold leading-snug text-default'>
                      {w.fullName}
                    </Text>
                    <Text className='text-base text-secondary'>
                      {[w.contractor?.name, w.phone]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Box>
                  <Menu position='bottom-end' withinPortal>
                    <Menu.Target>
                      <ActionIcon
                        size={44}
                        variant='subtle'
                        color='neutral'
                        aria-label={`Veprime për ${w.fullName}`}
                      >
                        <IconDots size={22} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconPencil size={18} />}
                        onClick={() => setEditing(w)}
                      >
                        Ndrysho
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconKey size={18} />}
                        onClick={() => setPinFor(w)}
                      >
                        PIN i ri
                      </Menu.Item>
                      <Menu.Item
                        leftSection={
                          w.active ? (
                            <IconUserOff size={18} />
                          ) : (
                            <IconUserCheck size={18} />
                          )
                        }
                        color={w.active ? 'danger' : undefined}
                        onClick={() =>
                          w.active
                            ? setDeactivating(w)
                            : update.mutate({ id: w.id, active: true })
                        }
                      >
                        {w.active ? 'Çaktivizo' : 'Aktivizo'}
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                </Box>
                <Box className='flex flex-wrap items-center gap-1.5'>
                  <StatusPill look={w.active ? ACTIVE : INACTIVE} size='sm' />
                  {isLocked(w) && (
                    <TagPill
                      label={`I bllokuar deri ${formatDayLabel(w.lockedUntil as string, { time: true })}`}
                      tone='danger'
                    />
                  )}
                  {w.projects.length === 0 ? (
                    <Text className='text-sm text-secondary'>Pa projekt</Text>
                  ) : (
                    w.projects.map((p) => (
                      <TagPill key={p.id} label={p.title} tone='primary' />
                    ))
                  )}
                </Box>
              </Card>
            </li>
          ))}
        </Box>
      </LoadState>

      <WorkerFormModal
        opened={adding || editing !== null}
        worker={editing}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
      />
      <ResetPinModal worker={pinFor} onClose={() => setPinFor(null)} />
      <ConfirmModal
        opened={deactivating !== null}
        title='Çaktivizo punëtorin'
        message={`${deactivating?.fullName ?? ''} nuk do të mund të hyjë më te /terren dhe nuk dërgon raporte. Raportet e tij mbeten. Mund ta aktivizosh përsëri kur të duash.`}
        confirmLabel='Po, çaktivizoje'
        loading={update.isPending}
        onClose={() => setDeactivating(null)}
        onConfirm={() =>
          deactivating &&
          update.mutate(
            { id: deactivating.id, active: false, confirm: true },
            { onSettled: () => setDeactivating(null) },
          )
        }
      />
    </>
  );
};

export default EngineerFieldWorkersPage;
