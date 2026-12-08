import { IconUser } from '@tabler/icons-react';
import type { ProfilePayload } from '../../api/employeeProfile';
import { profilePath } from '../../routes';
import { longDay } from '../../shared/profileText';
import { CardTitle, Empty, FactRow, ProfileCard, TextAction } from '../ui';

export const PersonalCard = ({ profile }: { profile: ProfilePayload }) => {
  const p = profile.personal!;
  const e = p.emergency;
  return (
    <ProfileCard labelledBy='ov-personal'>
      <CardTitle
        id='ov-personal'
        title='Të dhënat personale'
        icon={IconUser}
        action={
          <TextAction to={profilePath(profile.header.id, 'personal')}>
            Profili i plotë
          </TextAction>
        }
      />
      <FactRow
        label='Datëlindja'
        value={p.bornOn ? longDay(p.bornOn) : <Empty />}
      />
      <FactRow label='Adresa' value={p.address ?? <Empty />} />
      <FactRow
        label='Arsimi'
        value={
          p.education[0] ? (
            [p.education[0].degree, p.education[0].field]
              .filter(Boolean)
              .join(' · ')
          ) : (
            <Empty />
          )
        }
        sub={
          p.education[0] &&
          [p.education[0].school, p.education[0].year]
            .filter(Boolean)
            .join(' · ')
        }
      />
      <FactRow
        label='Kontakti emergjent'
        value={
          e.name ? [e.name, e.relation].filter(Boolean).join(' · ') : <Empty />
        }
        sub={e.phone}
        last
      />
    </ProfileCard>
  );
};
