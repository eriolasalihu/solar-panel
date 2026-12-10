import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel, PersonAvatar, TagPill } from '@/components/common';
import { fazatTabPath } from '@/features/fazat/routes';
import { NEED_KIND_LABEL } from '@/features/terreni/shared/terreni-fazat';
import { formatDate } from '@/utils';
import { useFazatReport } from '../queries';

const day = (iso: string | null) =>
  iso ? formatDate(iso, 'd MMM').toLowerCase() : '…';

const late = (n: number) => (n === 1 ? '1 ditë vonë' : `${n} ditë vonë`);

/**
 * Raporti javor › Fazat (blueprint §6): the late phases per person and
 * the blocked ones with the need that blocks them and who brings it.
 * Owners see every project; the others what concerns them.
 */
const FazatWeekReport = () => {
  const { data } = useFazatReport();
  if (!data) return null;
  const lateCount = data.late.reduce((n, p) => n + p.phases.length, 0);
  return (
    <Box className='mt-6 grid items-start gap-4 lg:grid-cols-2'>
      <Panel
        title='Fazat me vonesë'
        description={
          lateCount
            ? `${lateCount} ${lateCount === 1 ? 'fazë ka' : 'faza kanë'} kaluar afatin pa u mbyllur, sipas përgjegjësit.`
            : 'Asnjë fazë nuk ka kaluar afatin.'
        }
      >
        <Box className='flex flex-col gap-4'>
          {data.late.map((g) => (
            <Box key={g.person?.id ?? 0}>
              <Box className='mb-1.5 flex items-center gap-2'>
                <PersonAvatar person={g.person} size='sm' />
                <Text className='text-sm font-bold text-default'>
                  {g.person?.fullName ?? 'Pa përgjegjës'}
                </Text>
                <Text className='text-xs text-secondary'>
                  {g.phases.length === 1 ? '1 fazë' : `${g.phases.length} faza`}
                </Text>
              </Box>
              <Box className='flex flex-col divide-y divide-line'>
                {g.phases.map((p) => (
                  <Link
                    key={`${p.projectId}-${p.code}`}
                    to={fazatTabPath(p.projectId, p.code)}
                    className='flex items-center justify-between gap-3 py-2 no-underline'
                  >
                    <Box className='min-w-0'>
                      <Text className='text-sm font-semibold text-default'>
                        {p.nr} {p.title}
                      </Text>
                      <Text className='text-xs text-secondary'>
                        {p.projectTitle} · afati {day(p.planEnd)}
                        {p.inWork ? ' · në punë' : ' · pa nisur'}
                      </Text>
                    </Box>
                    <TagPill tone='danger' label={late(p.daysLate)} />
                  </Link>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      </Panel>
      <Panel
        title='Fazat e bllokuara'
        description={
          data.blocked.length
            ? 'Dita e nisjes erdhi dhe diçka mungon ende: çka, dhe kush e siguron.'
            : 'Asnjë fazë e bllokuar.'
        }
      >
        <Box className='flex flex-col divide-y divide-line'>
          {data.blocked.map((p) => (
            <Link
              key={`${p.projectId}-${p.code}`}
              to={fazatTabPath(p.projectId, p.code)}
              className='flex flex-col gap-1 py-2.5 no-underline'
            >
              <Box className='flex items-start justify-between gap-3'>
                <Box className='min-w-0'>
                  <Text className='text-sm font-semibold text-default'>
                    {p.nr} {p.title}
                  </Text>
                  <Text className='text-xs text-secondary'>
                    {p.projectTitle} · fillon {day(p.planStart)} ·{' '}
                    {p.responsible?.fullName ?? 'pa përgjegjës'}
                  </Text>
                </Box>
                <TagPill tone='danger' label='E bllokuar' />
              </Box>
              {p.needs.map((n, i) => (
                <Text key={i} className='text-xs text-default'>
                  <span className='font-semibold'>
                    Mungon · {NEED_KIND_LABEL[n.kind]}:
                  </span>{' '}
                  {n.text} · nga {n.provider?.fullName ?? 'askush'}
                  {n.due ? ` · duhej ${day(n.due)}` : ''}
                </Text>
              ))}
              {p.waitsFor.length > 0 && (
                <Text className='text-xs text-default'>
                  <span className='font-semibold'>Pret fazën:</span>{' '}
                  {p.waitsFor.join(', ')}
                </Text>
              )}
            </Link>
          ))}
        </Box>
      </Panel>
    </Box>
  );
};

export default FazatWeekReport;
