import { Anchor, Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { LoadState, Panel, StatusPill } from '@/components/common';
import { PAYMENT_LOOKS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useProjectPayments, useStageFilter } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatDate, formatEur } from '@/utils';

/** "Pagesat": each invoice paid, due or for later. Read-only here. */
const ProjectPaymentsSection = () => {
  const { project } = useProjectActions();
  const all = useProjectPayments(project.id);
  const stage = useStageFilter();
  // An invoice issued, or paid into, during the picked stage.
  const rows = all.rows.filter(({ invoice }) =>
    stage.inStage(invoice.issuedAt, ...invoice.payments.map((p) => p.paidAt)),
  );
  const totals = stage.active ? null : all.totals;
  const loading = all.loading || stage.loading;
  const failed = all.failed;

  return (
    <Panel
      title='Pagesat'
      compact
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
        empty={
          rows.length === 0 &&
          (stage.active
            ? stage.emptyText
            : 'Ende nuk ka fatura për këtë projekt.')
        }
      >
        {totals && (
          <Text className='mb-1 text-sm text-secondary'>
            Paguar <strong>{formatEur(totals.paidEur)}</strong> nga{' '}
            {formatEur(totals.invoicedEur)} të faturuara.
          </Text>
        )}
        <Box component='ul' className='divide-y divide-line'>
          {rows.map(({ invoice, state }) => (
            <Box
              component='li'
              key={invoice.id}
              className='flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between'
            >
              <Box className='min-w-0'>
                <Text className='text-sm font-semibold text-default'>
                  {invoice.description ?? `Fatura ${invoice.number}`}
                </Text>
                <Text className='text-xs text-secondary'>
                  {formatEur(invoice.amountEur)} · afati{' '}
                  {formatDate(invoice.dueDate, 'dd.MM.yyyy')}
                </Text>
              </Box>
              <StatusPill look={PAYMENT_LOOKS[state]} size='sm' />
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectPaymentsSection;
