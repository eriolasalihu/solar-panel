import { Box } from '@mantine/core';
import { IconBriefcase } from '@tabler/icons-react';
import type { ProfilePayload } from '../../api/employeeProfile';
import { profilePath } from '../../routes';
import { PayRow } from '../pay';
import {
  CONTRACT_TYPE_LABEL,
  daysLeftText,
  hoursText,
  longDay,
} from '../../shared/profileText';
import {
  CardTitle,
  Empty,
  FactRow,
  FileTile,
  ProfileCard,
  SquarePill,
  TextAction,
} from '../ui';

export const EmploymentCard = ({ profile }: { profile: ProfilePayload }) => {
  const { employment, header } = profile;
  const c = employment.contract;
  const soon =
    c?.daysLeft !== null &&
    c?.daysLeft !== undefined &&
    c.daysLeft <= employment.reminderDays;
  return (
    <ProfileCard labelledBy='ov-work'>
      <CardTitle
        id='ov-work'
        title='Punësimi dhe kontrata'
        icon={IconBriefcase}
        action={
          <TextAction to={profilePath(header.id, 'punesimi')}>
            Të gjitha
          </TextAction>
        }
      />
      {!c ? (
        <Box className='py-3 text-body text-secondary'>
          Ende pa kontratë në profil.
          {profile.can.editContract && ' Shtojeni te Punësimi.'}
          {profile.overview?.payRow && (
            <PayRow to={profilePath(header.id, 'paga')} />
          )}
        </Box>
      ) : (
        <>
          <FactRow
            label='Në ACE që nga'
            value={employment.since ? longDay(employment.since) : <Empty />}
            sub={employment.tenure}
          />
          <FactRow
            label='Lloji i kontratës'
            value={c.type ? CONTRACT_TYPE_LABEL[c.type] : <Empty />}
          />
          {c.endsOn && (
            <FactRow
              label='Përfundon më'
              value={longDay(c.endsOn)}
              pill={
                soon && (
                  <SquarePill tone={c.daysLeft! < 0 ? 'danger' : 'warning'}>
                    {daysLeftText(c.daysLeft!)}
                  </SquarePill>
                )
              }
            />
          )}
          <FactRow
            label='Orari'
            value={hoursText(c.hoursPerWeek) ?? <Empty />}
          />
          <FactRow
            label='Vendi i punës'
            value={c.workplace ?? <Empty />}
            last={!c.document && !profile.overview?.payRow}
          />
          {profile.overview?.payRow && (
            <PayRow to={profilePath(header.id, 'paga')} />
          )}
          {c.document && (
            <FileTile
              document={c.document}
              title={c.document.name}
              sub={[
                c.number,
                c.signedOn && `nënshkruar më ${longDay(c.signedOn)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          )}
        </>
      )}
    </ProfileCard>
  );
};
