import { Box, Text } from '@mantine/core';
import { Panel, PersonAvatar } from '@/components/common';
import { formatDate } from '@/utils';
import { useFazatLoad } from '../queries';

const day = (iso: string) => formatDate(iso, 'd MMM').toLowerCase();

/**
 * Struktura e kompanisë › Ngarkesa (blueprint §9): per person and week,
 * the open phases they hold and the supplies they owe, for 6 weeks. The
 * darker the cell, the fuller the week.
 */
const PeopleLoad = () => {
  const { data } = useFazatLoad();
  if (!data || data.people.length === 0) return null;
  const max = Math.max(
    1,
    ...data.people.flatMap((p) => p.weeks.map((w) => w.phases + w.supplies)),
  );
  const cols = `minmax(140px,1.4fr) repeat(${data.weeks.length}, minmax(64px,1fr))`;
  return (
    <Box component='section' className='mt-10'>
      <Panel
        title='Ngarkesa e fazave sipas javëve'
        description='Sa faza mban secili dhe sa furnizime i duhen, javë pas jave. «f» faza, «fu» furnizime.'
      >
        <Box className='overflow-x-auto'>
          <Box
            role='table'
            aria-label='Ngarkesa e fazave sipas javëve'
            className='grid min-w-[560px] gap-1'
            style={{ gridTemplateColumns: cols }}
          >
            <Box role='columnheader' />
            {data.weeks.map((w, i) => (
              <Text
                key={w.start}
                role='columnheader'
                className='text-center text-xs font-semibold text-secondary'
              >
                {i === 0 ? 'Kjo javë' : day(w.start)}
              </Text>
            ))}
            {data.people.map((p) => (
              <Box key={p.person.id} role='row' className='contents'>
                <Box
                  role='rowheader'
                  className='flex min-w-0 items-center gap-2 py-1'
                >
                  <PersonAvatar person={p.person} size='sm' />
                  <Text className='truncate text-sm font-semibold text-default'>
                    {p.person.fullName}
                  </Text>
                </Box>
                {p.weeks.map((w, i) => {
                  const n = w.phases + w.supplies;
                  const share = n / max;
                  return (
                    <Box
                      key={i}
                      role='cell'
                      aria-label={`${w.phases} faza, ${w.supplies} furnizime`}
                      className='flex flex-col items-center justify-center rounded-md py-1.5'
                      style={{
                        background: n
                          ? `rgba(28, 56, 103, ${0.08 + share * 0.5})`
                          : 'transparent',
                        color: share > 0.6 ? '#FFFFFF' : undefined,
                      }}
                    >
                      <Text className='text-sm font-bold leading-tight'>
                        {n ? `${w.phases} f` : '–'}
                      </Text>
                      {w.supplies > 0 && (
                        <Text className='text-[11px] leading-tight'>
                          {w.supplies} fu
                        </Text>
                      )}
                    </Box>
                  );
                })}
              </Box>
            ))}
          </Box>
        </Box>
      </Panel>
    </Box>
  );
};

export default PeopleLoad;
