import { Box, Drawer, Text } from '@mantine/core';
import { useDamageReports } from '@/api/queries';
import { DAMAGE_LOCATIONS } from '@/config';
import { useIsMobile } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { formatQuantity } from '@/utils';
import { DamageDetails } from '@/components/stock';

type DamageDetailDrawerProps = {
  /** The report opened; null keeps the drawer closed. */
  report: IDamageReport | null;
  onClose: () => void;
};

/**
 * A damage report in a drawer from the right (full screen on phones):
 * photos, the decision while it waits, the description, the facts and
 * the history. It follows the fresh list, so a decision shows at once.
 */
const DamageDetailDrawer = ({ report, onClose }: DamageDetailDrawerProps) => {
  const isMobile = useIsMobile();
  const { data } = useDamageReports(report ? undefined : null);
  const fresh = report && (data?.find((r) => r.id === report.id) ?? report);

  return (
    <Drawer
      opened={Boolean(report)}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 480}
      title={
        fresh && (
          <Box className='min-w-0'>
            <Text className='truncate text-lg font-semibold text-default'>
              {fresh.product.name}
            </Text>
            <Text className='text-[13px] text-secondary'>
              {formatQuantity(fresh.quantity, fresh.product.unit)} ·{' '}
              {DAMAGE_LOCATIONS[fresh.location].short}
            </Text>
          </Box>
        )
      }
      classNames={{
        header: 'border-b border-line pt-[max(1rem,env(safe-area-inset-top))]',
        title: 'min-w-0',
        body: 'pt-4',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll', size: 'lg' }}
    >
      {fresh && <DamageDetails report={fresh} />}
    </Drawer>
  );
};

export default DamageDetailDrawer;
