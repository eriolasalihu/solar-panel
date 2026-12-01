import { Box, Button, Text } from '@mantine/core';
import { IconFileInvoice, IconFileText } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, IconTile, SectionHeader } from '@/components/common';
import { formatCents, formatFinanceDate } from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useFinanceSot } from '../queries';

/**
 * Sot · Financa (decisions 5 and 9): the invoices an owner sent to Erza
 * ("Faturo") and the projects that need their client contract. Computed by
 * the server; each item goes away by itself once the work is saved. Shows
 * nothing while the flag is off, for a login without Financa, or when there
 * is nothing to do.
 */
const FinanceSotCard = ({ className }: { className?: string }) => {
  const can = useFinanceCan();
  const { data: tasks = [] } = useFinanceSot(can.view);
  if (!can.view || tasks.length === 0) return null;
  return (
    <Card padding='lg' className={className}>
      <SectionHeader
        title={`Financa · ${tasks.length}`}
        description='Puna që pret në Financa sot'
        order={3}
        size='sm'
        className='mb-2'
      />
      <Box className='max-h-[320px] divide-y divide-line overflow-y-auto'>
        {tasks.map((t) => (
          <Box key={t.key} className='flex items-center gap-3 py-2.5'>
            <IconTile
              icon={t.kind === 'faturo' ? IconFileInvoice : IconFileText}
              tone={t.kind === 'faturo' ? 'info' : 'warning'}
              size='sm'
            />
            <Box className='min-w-0 flex-1'>
              <Text className='text-sub font-bold text-default'>{t.title}</Text>
              <Text className='text-caption text-secondary'>
                {[
                  t.amountCents != null ? formatCents(t.amountCents) : null,
                  t.since
                    ? `që më ${formatFinanceDate(t.since.slice(0, 10), false)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Box>
            <Button
              component={Link}
              to={t.link}
              size='compact-sm'
              variant='light'
            >
              {t.kind === 'faturo' ? 'Hap këstin' : 'Shto kontratën'}
            </Button>
          </Box>
        ))}
      </Box>
    </Card>
  );
};

export default FinanceSotCard;
