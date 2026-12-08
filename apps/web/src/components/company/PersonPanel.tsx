import { ActionIcon, Box, Button, Menu, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import {
  IconArrowRight,
  IconBulb,
  IconDots,
  IconPencil,
  IconSquareCheck,
  IconTrash,
  IconUserOff,
} from '@tabler/icons-react';
import { useTasks } from '@/api/queries';
import {
  Callout,
  Card,
  PersonAvatar,
  SectionHeader,
  StatusPill,
} from '@/components/common';
import { OVERLOADED_LOOK } from '@/config';
import { TaskList } from '@/components/work';
import { type IStructurePerson } from '@/interfaces';
import { formatDate, pluralize } from '@/utils';

/** What the employee profile adds to the panel when it is on. */
export type PersonPanelProfile = {
  href: string;
  /** "Kontrata deri", where this login may see the contract. */
  contractEndsOn: string | null;
  /** "Pushim i mbetur", where this login may see leave. */
  leaveLeft: number | null;
  /** "Në pushim deri …" (everyone). */
  awayUntil: string | null;
  /** Owners only change people; others see no menu. */
  canEdit: boolean;
  left: boolean;
  onLeave: () => void;
};

const PersonPanel = ({
  person,
  onEdit,
  onDelete,
  profile,
}: {
  person: IStructurePerson;
  onEdit: () => void;
  onDelete: () => void;
  profile?: PersonPanelProfile;
}) => {
  const { data: tasks = [] } = useTasks({ open: true });
  const theirTasks = tasks.filter((t) => t.assigneeId === person.id);
  // Unique duties, the phases they lead first.
  const duties = [...person.duties]
    .sort(
      (a, b) =>
        Number(b.isLead) - Number(a.isLead) || a.phaseNumber - b.phaseNumber,
    )
    .filter((d, i, all) => all.findIndex((x) => x.duty === d.duty) === i);

  return (
    <Card padding='sm'>
      <Box className='flex items-start gap-3'>
        <PersonAvatar person={person} size={52} withTooltip={false} />
        <Box className='min-w-0 flex-1'>
          <Box className='flex flex-wrap items-center gap-2'>
            <Text className='text-lg font-semibold text-default'>
              {person.fullName}
            </Text>
            {person.overloaded && (
              <StatusPill look={OVERLOADED_LOOK} size='sm' />
            )}
          </Box>
          <Text className='text-sm text-secondary'>
            Mban {pluralize(person.roles.length, 'rol', 'role')} dhe udhëheq{' '}
            {person.phasesLed} nga 11 fazat.
          </Text>
          {(person.email || person.phone) && (
            <Text className='mt-1 text-xs text-secondary'>
              {[person.email, person.phone].filter(Boolean).join(' · ')}
            </Text>
          )}
        </Box>
        {(!profile || profile.canEdit) && (
          <Menu position='bottom-end' withinPortal>
            <Menu.Target>
              <ActionIcon
                variant='subtle'
                color='neutral'
                aria-label={`Veprime për ${person.fullName}`}
              >
                <IconDots size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconPencil size={14} />}
                onClick={onEdit}
              >
                Ndrysho
              </Menu.Item>
              {profile ? (
                // The profile keeps a person who leaves (spec A-8).
                !profile.left && (
                  <Menu.Item
                    color='danger'
                    leftSection={<IconUserOff size={14} />}
                    onClick={profile.onLeave}
                  >
                    Shëno si të larguar
                  </Menu.Item>
                )
              ) : (
                <Menu.Item
                  color='danger'
                  leftSection={<IconTrash size={14} />}
                  onClick={onDelete}
                >
                  Hiq
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        )}
      </Box>

      {profile && (
        <Box className='mt-4 flex flex-col gap-3'>
          {profile.awayUntil && !profile.left && (
            <Box className='flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm'>
              <span className='text-secondary'>Në pushim deri</span>
              <span className='font-semibold text-default'>
                {formatDate(profile.awayUntil, 'd MMM yyyy').toLowerCase()}
              </span>
            </Box>
          )}
          {profile.leaveLeft !== null && (
            <Box className='flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm'>
              <span className='text-secondary'>Pushim i mbetur</span>
              <span className='font-semibold text-default'>
                {String(profile.leaveLeft).replace('.', ',')} ditë
              </span>
            </Box>
          )}
          {profile.contractEndsOn && (
            <Box className='flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm'>
              <span className='text-secondary'>Kontrata deri</span>
              <span className='font-semibold text-default'>
                {formatDate(profile.contractEndsOn, 'd MMM yyyy').toLowerCase()}
              </span>
            </Box>
          )}
          <Button
            component={Link}
            to={profile.href}
            variant='default'
            rightSection={<IconArrowRight size={16} aria-hidden />}
          >
            Hap profilin
          </Button>
        </Box>
      )}

      <SectionHeader
        title='Detyrat në faza'
        order={3}
        size='sm'
        className='mt-4'
      />
      {duties.length ? (
        <Box component='ul' className='flex flex-col gap-2'>
          {duties.map((d) => (
            <Box
              component='li'
              key={`${d.phase}-${d.duty}`}
              className='flex items-start gap-2 text-sm'
            >
              <IconSquareCheck
                size={17}
                className={`mt-px shrink-0 ${d.isLead ? 'text-primary-fg' : 'text-tertiary'}`}
              />
              <span>
                {d.duty}
                <span className='text-xs text-secondary'>
                  {' '}
                  · {d.phaseNumber}. {d.phaseLabel}
                  {d.isLead ? ' (udhëheq)' : ''}
                </span>
              </span>
            </Box>
          ))}
        </Box>
      ) : (
        <Text className='text-sm text-secondary'>Nuk ka detyra në faza.</Text>
      )}

      {person.overloaded && (
        <Callout tone='warning' icon={IconBulb} className='mt-4'>
          <b>Sugjerim:</b> {person.fullName} {person.overloadReason}. Merrni
          parasysh t’ia kaloni një nga rolet dikujt tjetër, që një mungesë e
          vetme të mos e ndalë punën.
        </Callout>
      )}

      <SectionHeader
        title='Detyrat e hapura'
        order={3}
        size='sm'
        className='mt-4'
      />
      <Box className='mt-1'>
        <TaskList
          tasks={theirTasks}
          showDeal
          readOnly
          emptyText='Nuk ka detyra të hapura.'
        />
      </Box>
    </Card>
  );
};

export default PersonPanel;
