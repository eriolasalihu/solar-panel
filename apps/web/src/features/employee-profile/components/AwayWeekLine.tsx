import { Box } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useAway, useEmployeeProfileMe } from '../queries';
import { profilePath } from '../routes';
import { addDays, rangeText } from '../shared/leaveText';

/**
 * Raporti javor (profile spec 10): who was away in the week, in one line.
 * Dates only, never the kind of absence (a colleague may read the report).
 * Nothing while the profile is off or nobody was away. The PDF and the
 * email do not carry it yet.
 */
export const AwayWeekLine = ({ monday }: { monday: string }) => {
  const { on } = useEmployeeProfileMe();
  const sunday = addDays(monday, 6);
  const { data: away = [] } = useAway(monday, sunday, on);
  if (!on || away.length === 0) return null;
  return (
    <Box
      component='p'
      className='mb-4 mt-0 rounded-xl bg-surface-muted px-4 py-3 text-body text-secondary'
    >
      <b className='text-default'>Mungonin këtë javë: </b>
      {away.map((a, i) => {
        const days = a.days.filter((d) => d >= monday && d <= sunday);
        return (
          <span key={a.employee.id}>
            {i > 0 && ', '}
            <Link
              to={profilePath(a.employee.id)}
              className='font-semibold text-default no-underline hover:text-primary-fg'
            >
              {a.employee.fullName}
            </Link>{' '}
            ({rangeText(days[0]!, days[days.length - 1]!)})
          </span>
        );
      })}
      .
    </Box>
  );
};
