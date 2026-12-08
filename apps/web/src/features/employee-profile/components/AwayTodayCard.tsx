import { Box } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { pluralize, toApiDate } from '@/utils';
import { useAway, useEmployeeProfileMe } from '../queries';
import { profilePath } from '../routes';
import { shortDate } from '../shared/leaveText';

/**
 * Sot (profile spec 10): who is away today, as "Në pushim deri …". Only
 * dates reach this card, never the kind of absence. Nothing is drawn while
 * the profile is off or when everyone is at work.
 */
export const AwayTodayCard = () => {
  const { on } = useEmployeeProfileMe();
  const today = toApiDate(new Date());
  const { data: away = [] } = useAway(today, today, on);
  if (!on || away.length === 0) return null;
  return (
    <Panel
      title='Sot mungojnë'
      description={pluralize(away.length, 'person', 'persona')}
    >
      <Box component='ul' className='m-0 list-none divide-y divide-line p-0'>
        {away.map((a) => (
          <Box
            component='li'
            key={a.employee.id}
            className='flex items-center justify-between gap-3 py-3'
          >
            <Link
              to={profilePath(a.employee.id)}
              className='font-semibold text-default no-underline hover:text-primary-fg'
            >
              {a.employee.fullName}
            </Link>
            <span className='whitespace-nowrap text-sm text-secondary'>
              {a.untilFrom
                ? `Në pushim deri ${shortDate(a.untilFrom)}`
                : 'Në pushim'}
            </span>
          </Box>
        ))}
      </Box>
    </Panel>
  );
};
