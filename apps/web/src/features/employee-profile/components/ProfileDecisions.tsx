import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { useEmployeeProfileMe, useProfileDecisions } from '../queries';
import { ABSENCE_LABEL, daysText, rangeText } from '../shared/leaveText';
import { daysLeftText, longDay } from '../shared/profileText';
import { SquarePill } from './ui';

/**
 * Pasqyra "Kërkon vendimin tënd" (profile spec 7 and 10), owners only:
 * leave requests waiting for a decision, contracts that end within 60
 * days (or ended) and probation that ends within 14. Each row opens the
 * right tab of the profile. Nothing is drawn while the profile is off or
 * nothing waits.
 */
export const ProfileDecisions = () => {
  const { on, me } = useEmployeeProfileMe();
  const may = on && me.isOwner;
  const { data } = useProfileDecisions(may);
  const requests = data?.requests ?? [];
  const contracts = data?.contracts ?? [];
  if (!may || requests.length + contracts.length === 0) return null;
  return (
    <Panel
      title='Kërkon vendimin tënd'
      description='Kërkesat për pushim dhe kontratat që mbarojnë.'
    >
      <Box component='ul' className='m-0 list-none divide-y divide-line p-0'>
        {requests.map((r) => (
          <Row
            key={`r${r.absenceId}`}
            to={r.link}
            pill={<SquarePill tone='primary'>Në pritje</SquarePill>}
            title={`${r.employee.fullName} · ${ABSENCE_LABEL[r.kind].toLowerCase()}`}
            sub={`${rangeText(r.fromOn, r.toOn)} · ${daysText(r.workingDays)} pune`}
            action='Vendos'
          />
        ))}
        {contracts.map((c) => (
          <Row
            key={`${c.kind}${c.contractId}`}
            to={c.link}
            pill={
              <SquarePill tone={c.days < 0 ? 'danger' : 'warning'}>
                {c.days < 0 ? 'Ka mbaruar' : daysLeftText(c.days)}
              </SquarePill>
            }
            title={`${c.employee.fullName} · ${
              c.kind === 'probation_ends'
                ? 'puna provuese'
                : c.kind === 'contract_ended'
                  ? 'kontrata ka mbaruar'
                  : 'kontrata mbaron'
            }`}
            sub={`${c.kind === 'contract_ended' ? 'Mbaroi' : 'Përfundon'} më ${longDay(c.date)}`}
            action={c.kind === 'probation_ends' ? 'Vendos' : 'Përgatit'}
          />
        ))}
      </Box>
    </Panel>
  );
};

const Row = ({
  to,
  pill,
  title,
  sub,
  action,
}: {
  to: string;
  pill: ReactNode;
  title: string;
  sub: string;
  action: string;
}) => (
  <Box component='li'>
    <Link
      to={to}
      className='flex items-center gap-3 py-2.5 text-default no-underline hover:bg-surface-muted'
    >
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-semibold text-default'>{title}</Text>
        <Text className='text-sm text-secondary'>{sub}</Text>
      </Box>
      {pill}
      <span className='text-sm font-semibold text-primary-fg'>{action}</span>
    </Link>
  </Box>
);
