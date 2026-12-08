import { Box, Button } from '@mantine/core';
import { daysLeftText, longDay } from '../../shared/profileText';
import { SquarePill } from '../ui';
import type { ProfileContract } from '../../api/employeeProfile';

/** The fixed-term contract ends soon (or has ended): decide what follows. */
export const RenewalBanner = ({
  contract: banner,
  canEdit,
  onRenew,
}: {
  contract: ProfileContract;
  canEdit: boolean;
  onRenew: () => void;
}) => (
  <Box
    role='status'
    className='flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[14px] border border-warning-line bg-warning-soft px-[18px] py-3.5'
  >
    <SquarePill
      tone={banner.daysLeft! < 0 ? 'danger' : 'warning'}
      className='py-1'
    >
      {daysLeftText(banner.daysLeft!)}
    </SquarePill>
    <Box component='span' className='flex-[1_1_320px] text-body text-default'>
      {banner.daysLeft! < 0
        ? `Kontrata me afat mbaroi më ${longDay(banner.endsOn!)}. Vendos: vazhdim, kontratë pa afat, ose mbyllje.`
        : `Kontrata me afat mbaron më ${longDay(banner.endsOn!)}. Vendos: vazhdim, kontratë pa afat, ose mbyllje.`}
    </Box>
    {canEdit && (
      <Button size='md' color='navy' onClick={onRenew}>
        Përgatit vazhdimin
      </Button>
    )}
  </Box>
);
