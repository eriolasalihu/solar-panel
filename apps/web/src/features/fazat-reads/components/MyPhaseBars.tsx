import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { fazatTabPath } from '@/features/fazat/routes';
import { FAZA_STATUS_LABEL } from '@/features/terreni/shared/terreni-fazat';
import { formatDate } from '@/utils';
import { useFazatBars } from '../queries';

const DAY = 86_400_000;
const day = (iso: string) => formatDate(iso, 'd MMM').toLowerCase();

const BAR: Record<string, string> = {
  ne_pune: '#1C3867',
  me_vonese: '#9B3A2E',
  e_bllokuar: '#9B3A2E',
  rrezikon: '#B5553F',
  nevoje_vonon: '#B07A2A',
};

/**
 * Takimet › Fazat e mia (blueprint §6): my open phases across projects
 * as bars over the days the calendar shows, from start to deadline.
 */
const MyPhaseBars = ({ from, to }: { from: string; to: string }) => {
  const { data } = useFazatBars(from, to);
  if (!data || data.bars.length === 0) return null;
  const a = Date.parse(from);
  const span = Date.parse(to) + DAY - a;
  const pct = (t: number) => Math.max(0, Math.min(100, ((t - a) / span) * 100));
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  return (
    <Box className='mb-4'>
      <Panel
        compact
        title='Fazat e mia'
        description={`${data.bars.length === 1 ? '1 fazë' : `${data.bars.length} faza`} në këto ditë, nga fillimi deri te afati.`}
      >
        <Box className='flex flex-col gap-2'>
          {data.bars.map((b) => {
            const left = pct(Date.parse(b.planStart));
            const right = pct(Date.parse(b.planEnd) + DAY);
            return (
              <Link
                key={`${b.projectId}-${b.code}`}
                to={fazatTabPath(b.projectId, b.code)}
                className='grid items-center gap-x-3 gap-y-1 no-underline sm:grid-cols-[minmax(0,260px)_1fr]'
              >
                <Box className='min-w-0'>
                  <Text className='truncate text-sm font-semibold text-default'>
                    {b.nr} {b.title} · {b.projectTitle}
                  </Text>
                  <Text className='text-xs text-secondary'>
                    {day(b.planStart)} → {day(b.planEnd)} ·{' '}
                    {FAZA_STATUS_LABEL[b.status]}
                    {b.role === 'ndihmes' ? ' · ndihmës' : ''}
                  </Text>
                </Box>
                <Box
                  aria-hidden
                  className='relative h-3 rounded-full bg-surface-muted'
                >
                  <Box
                    className='absolute top-0 h-3 rounded-full'
                    style={{
                      left: `${left}%`,
                      width: `max(6px, ${right - left}%)`,
                      background: BAR[b.status] ?? '#7C8DA5',
                      opacity: b.role === 'ndihmes' ? 0.55 : 1,
                    }}
                  />
                  {today >= a && today < a + span && (
                    <Box
                      className='absolute -top-1 h-5 w-0.5 rounded bg-[#112137]'
                      style={{ left: `${pct(today)}%` }}
                    />
                  )}
                </Box>
              </Link>
            );
          })}
        </Box>
      </Panel>
    </Box>
  );
};

export default MyPhaseBars;
