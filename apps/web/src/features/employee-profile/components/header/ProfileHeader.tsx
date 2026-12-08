import { ActionIcon, Box, Button, Menu } from '@mantine/core';
import {
  IconCalendarPlus,
  IconDots,
  IconHistory,
  IconMail,
  IconPencil,
  IconPhone,
  IconStethoscope,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import { DEPARTMENT_LABELS, TONE_CLASSES } from '@/config';
import { initials } from '@/utils';
import type { ProfilePayload, ProfilePerson } from '../../api/employeeProfile';
import { PROFILE_TABS, profilePath, type ProfileTabKey } from '../../routes';
import { shortDate } from '../../shared/leaveText';
import { shortDay } from '../../shared/profileText';
import { PeopleMenu } from '.';

// Board "Koka e profilit": breadcrumb, then the card with the photo
// (initials), name and status, position · department · reports to, the
// work contacts, the actions, and the tab bar.

export const ProfileHeader = ({
  profile,
  people,
  tab,
  onEdit,
  onLeave,
  onRejoin,
  onHistory,
  onAbsence,
  onSick,
}: {
  profile: ProfilePayload;
  people: ProfilePerson[];
  tab: ProfileTabKey;
  onEdit: () => void;
  onLeave: () => void;
  onRejoin: () => void;
  onHistory: () => void;
  /** Shto mungesë (owners) / Kërko pushim (the employee). */
  onAbsence: () => void;
  /** Jam i sëmurë (the employee). */
  onSick: () => void;
}) => {
  const h = profile.header;
  const { can } = profile;
  const left = h.status === 'LARGUAR';
  const away = !left && h.awayUntil;
  const tabs = PROFILE_TABS.filter((t) => can.tabs.includes(t.key));
  const docs = profile.documents;

  return (
    <Box className='rounded-card-sm border border-line bg-surface px-7 pt-7'>
      <Box className='flex flex-wrap items-center gap-x-6 gap-y-5'>
        <Box
          aria-hidden
          className='flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-[30px] font-bold text-navy-fg'
        >
          {initials(h.fullName)}
        </Box>
        <Box className='flex min-w-0 flex-[1_1_380px] flex-col gap-2'>
          <Box className='flex flex-wrap items-center gap-3'>
            <Box
              component='h1'
              className='m-0 text-[30px] font-bold leading-tight tracking-tightest text-default'
            >
              {h.fullName}
            </Box>
            <Box
              component='span'
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold',
                left
                  ? TONE_CLASSES.neutral
                  : away
                    ? TONE_CLASSES.primary
                    : TONE_CLASSES.success,
              )}
            >
              <Box
                component='span'
                aria-hidden
                className={cx(
                  'h-1.5 w-1.5 rounded-full',
                  left
                    ? 'bg-neutral-solid'
                    : away
                      ? 'bg-leave-annual'
                      : 'bg-success-solid',
                )}
              />
              {left
                ? `Larguar${h.leftOn ? ` · ${shortDay(h.leftOn)}` : ''}`
                : away
                  ? `Në pushim deri ${shortDate(away)}`
                  : 'Aktiv'}
            </Box>
          </Box>
          <Box className='text-[15px] text-secondary'>
            {h.role} · {DEPARTMENT_LABELS[h.department]}
            {h.reportsTo && (
              <>
                {' · Raporton te '}
                <Link
                  to={profilePath(h.reportsTo.id)}
                  className='font-semibold text-default no-underline hover:text-primary-fg'
                >
                  {h.reportsTo.fullName}
                </Link>
              </>
            )}
          </Box>
          {(h.email || h.phone) && (
            <Box className='flex flex-wrap gap-x-[22px] gap-y-1.5 text-sm text-secondary'>
              {h.email && (
                <a
                  href={`mailto:${h.email}`}
                  className='inline-flex items-center gap-2 text-secondary no-underline hover:text-default'
                >
                  <IconMail size={16} stroke={1.8} aria-hidden />
                  {h.email}
                </a>
              )}
              {h.phone && (
                <a
                  href={`tel:${h.phone.replace(/\s+/g, '')}`}
                  className='inline-flex items-center gap-2 text-secondary no-underline hover:text-default'
                >
                  <IconPhone size={16} stroke={1.8} aria-hidden />
                  {h.phone}
                </a>
              )}
            </Box>
          )}
        </Box>
        <Box className='flex flex-wrap items-center gap-2.5'>
          <PeopleMenu people={people} currentId={h.id} tab={tab} />
          {!left && can.decideLeave && (
            <Button
              size='md'
              variant='default'
              leftSection={<IconCalendarPlus size={16} aria-hidden />}
              onClick={onAbsence}
            >
              Shto mungesë
            </Button>
          )}
          {!left && can.askLeave && (
            <>
              <Button
                size='md'
                variant='default'
                leftSection={<IconStethoscope size={16} aria-hidden />}
                onClick={onSick}
              >
                Jam i sëmurë
              </Button>
              <Button
                size='md'
                color='navy'
                leftSection={<IconCalendarPlus size={16} aria-hidden />}
                onClick={onAbsence}
              >
                Kërko pushim
              </Button>
            </>
          )}
          {can.editHeader && (
            <>
              <Button
                size='md'
                color='navy'
                leftSection={<IconPencil size={16} aria-hidden />}
                onClick={onEdit}
              >
                Ndrysho profilin
              </Button>
              <Menu position='bottom-end' withinPortal>
                <Menu.Target>
                  <ActionIcon
                    size={44}
                    variant='default'
                    radius='md'
                    aria-label={`Më shumë për ${h.fullName}`}
                  >
                    <IconDots size={18} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconHistory size={14} />}
                    onClick={onHistory}
                  >
                    Shiko historikun
                  </Menu.Item>
                  {left ? (
                    <Menu.Item
                      leftSection={<IconUserCheck size={14} />}
                      onClick={onRejoin}
                    >
                      Kthe në Aktiv
                    </Menu.Item>
                  ) : (
                    <Menu.Item
                      color='danger'
                      leftSection={<IconUserOff size={14} />}
                      onClick={onLeave}
                    >
                      Shëno si të larguar
                    </Menu.Item>
                  )}
                </Menu.Dropdown>
              </Menu>
            </>
          )}
        </Box>
      </Box>

      <Box
        component='nav'
        aria-label='Skedat e profilit'
        className='mt-6 flex flex-wrap gap-x-[30px] gap-y-1 border-t border-line'
      >
        {tabs.map((t) => {
          const badge =
            t.key === 'dokumentet' && docs && docs.missing > 0
              ? `${docs.done}/${docs.total}`
              : t.key === 'pushimet' && h.openRequests > 0
                ? String(h.openRequests)
                : null;
          const badgeLabel =
            t.key === 'pushimet'
              ? `${h.openRequests} kërkesë në pritje`
              : `${docs?.missing ?? 0} mungojnë`;
          return (
            <Link
              key={t.key}
              to={profilePath(h.id, t.key)}
              aria-current={t.key === tab ? 'page' : undefined}
              className={cx(
                'inline-flex h-[52px] items-center gap-2 border-b-2 text-[14.5px] font-semibold no-underline',
                t.key === tab
                  ? 'border-primary text-primary-fg'
                  : 'border-transparent text-secondary hover:text-default',
              )}
            >
              {t.label}
              {badge && (
                <Box
                  component='span'
                  className={cx(
                    'rounded-md px-[7px] py-0.5 text-xs font-bold',
                    TONE_CLASSES.warning,
                  )}
                  aria-label={badgeLabel}
                >
                  {badge}
                </Box>
              )}
            </Link>
          );
        })}
      </Box>
    </Box>
  );
};
