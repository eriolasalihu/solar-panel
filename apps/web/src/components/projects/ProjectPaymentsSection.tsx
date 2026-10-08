import { Anchor, Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { LoadState, Panel, StatusPill } from '@/components/common';
import { PAYMENT_LOOKS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useProjectPayments } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatDate, formatEur } from '@/utils';

/** "Pagesat": each invoice paid, due or for later. Read-only here. */
const ProjectPaymentsSection = () => {
  const { project } = useProjectActions();
  const { rows, totals, loading, failed } = useProjectPayments(project.id);

  return (
    <Panel
      title='Pagesat'
      footer={
        <>
          Faturat menaxhohen te{' '}
          <Anchor component={Link} to={ROUTE_PATHS.FINANCE} className='text-sm'>
            Financat
          </Anchor>
          .
        </>
      }
    >
      <LoadState
        loading={loading}
        error={failed ? PROJECT_LOAD_ERRORS.payments : null}
        empty={rows.length === 0 && 'Ende nuk ka fatura për këtë projekt.'}
      >
        {totals && (
          <Text className='mb-2 text-base text-secondary'>
            Paguar <strong>{formatEur(totals.paidEur)}</strong> nga{' '}
            {formatEur(totals.invoicedEur)} të faturuara.
          </Text>
        )}
        <Box component='ul' className='divide-y divide-line'>
          {rows.map(({ invoice, state }) => (
            <Box
              component='li'
              key={invoice.id}
              className='flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between'
            >
              <Box className='min-w-0'>
                <Text className='text-base font-semibold text-default'>
                  {invoice.description ?? `Fatura ${invoice.number}`}
                </Text>
                <Text className='text-base text-secondary'>
                  {formatEur(invoice.amountEur)} · afati{' '}
                  {formatDate(invoice.dueDate, 'dd.MM.yyyy')}
                </Text>
              </Box>
              <StatusPill look={PAYMENT_LOOKS[state]} />
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectPaymentsSection;
