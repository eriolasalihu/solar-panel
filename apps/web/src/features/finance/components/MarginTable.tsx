import { Anchor, Box, Text } from '@mantine/core';
import { IconTrendingUp } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState, SectionHeader, TagPill } from '@/components/common';
import { useMargins } from '../queries/projects';
import { Bar, FinancedByAce, Money } from './ui';
import { TABLE_ROW, TABLE_TD, TABLE_TH } from './tableStyles';

/** "Marzha sipas projekteve" (8.1): cost from Stoku and tagged bills. */
const MarginTable = () => {
  const { data = [], isLoading, isError } = useMargins();
  const th = TABLE_TH;
  const num = `${TABLE_TD} text-right tabular-nums`;
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Marzha sipas projekteve'
        description='Kosto deri sot = materiali i dalë nga Stoku + faturat e marra për projektin, pa TVSH. Kostot si të faturuara, jo si të paguara.'
        order={3}
        size='sm'
        className='mb-3'
      />
      {isLoading ? null : isError ? (
        <Text className='text-sub text-secondary'>Marzha nuk u ngarkua.</Text>
      ) : data.length === 0 ? (
        <EmptyState compact icon={IconTrendingUp} title='Asnjë projekt'>
          Del këtu kur projekti ka kontratë me klientin.
        </EmptyState>
      ) : (
        <Box className='overflow-x-auto'>
          <table className='w-full min-w-[860px] border-collapse'>
            <thead>
              <tr className='border-b border-line'>
                <th className={th}>Projekti</th>
                <th className={`${th} text-right`}>Kontrata (neto)</th>
                <th className={th}>Faturuar</th>
                <th className={`${th} text-right`}>Kosto deri sot</th>
                <th className={`${th} text-right`}>Marzha e pritur</th>
                <th className={`${th} text-right`}>Financuar nga ACE</th>
                <th className={th}>Shënim</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.project.id} className={TABLE_ROW}>
                  <td className='px-3 py-2'>
                    <Anchor
                      component={Link}
                      to={`/projects/${r.project.id}?tab=money`}
                      className='text-sub font-bold'
                    >
                      {r.project.title}
                    </Anchor>
                    {r.project.code && (
                      <Text className='text-caption text-secondary'>
                        {r.project.code}
                      </Text>
                    )}
                  </td>
                  <td className={num}>
                    <Money cents={r.contractNetCents} />
                  </td>
                  <td className='px-3 py-2'>
                    <Bar
                      ratio={r.invoicedShare}
                      label={`${Math.round(r.invoicedShare * 100)}%`}
                    />
                  </td>
                  <td className={num}>
                    <Money cents={r.costSoFarCents} />
                    {r.budgetCents != null && (
                      <Text className='text-caption text-secondary'>
                        buxheti <Money cents={r.budgetCents} />
                      </Text>
                    )}
                  </td>
                  <td className={num}>
                    <Money cents={r.expectedMarginCents} strong />
                    <Text className='text-caption text-secondary'>
                      deri sot <Money cents={r.marginSoFarCents} />
                    </Text>
                  </td>
                  <td className={num}>
                    <FinancedByAce cents={r.financedByAceCents} />
                  </td>
                  <td className='px-3 py-2'>
                    {r.overBudget ? (
                      <TagPill label='Mbi buxhet' tone='danger' />
                    ) : r.budgetCents == null ? (
                      <Text className='text-caption text-secondary'>
                        pa buxhet
                      </Text>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      )}
    </Card>
  );
};

export default MarginTable;
