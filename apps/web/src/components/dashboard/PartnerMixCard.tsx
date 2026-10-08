import { Box, Text } from '@mantine/core';
import {
  IconBuildingBank,
  IconBuildingSkyscraper,
  IconBuildingStore,
  IconHome,
  type Icon,
} from '@tabler/icons-react';
import { useId } from 'react';
import { Card, IconTile, SectionHeader } from '@/components/common';
import { PARTNER_TYPE_LABELS, partnerTypeHex } from '@/config';
import { PartnerType, type IPartner } from '@/interfaces';

const TYPE_ICONS: Record<PartnerType, Icon> = {
  [PartnerType.BUSINESS]: IconBuildingSkyscraper,
  [PartnerType.RESIDENTIAL]: IconHome,
  [PartnerType.PUBLIC_INSTITUTION]: IconBuildingBank,
  [PartnerType.RESELLER]: IconBuildingStore,
};

// Bar colours are the type's categorical chart colour, always shown next to
// the type name (never colour alone); the icon tiles stay neutral.
const PartnerMixCard = ({ partners }: { partners: IPartner[] }) => {
  const headingId = useId();
  const total = partners.length;

  return (
    <Card component='section' aria-labelledby={headingId} className='h-full'>
      <SectionHeader
        id={headingId}
        title='Llojet e partnerëve'
        order={3}
        size='sm'
      />
      <Box className='mt-4 flex flex-col gap-4'>
        {Object.values(PartnerType).map((type) => {
          const count = partners.filter((p) => p.type === type).length;
          const share = total ? Math.round((count / total) * 100) : 0;
          return (
            <Box key={type} className='flex items-center gap-3'>
              <IconTile icon={TYPE_ICONS[type]} tone='neutral' />
              <Box className='min-w-0 flex-1'>
                <Box className='flex items-baseline justify-between gap-2'>
                  <Text className='truncate text-sm text-default'>
                    {PARTNER_TYPE_LABELS[type]}
                  </Text>
                  <Text className='text-sm font-semibold text-default'>
                    {count}
                    <span className='ml-1 text-xs font-normal text-secondary'>
                      {share}%
                    </span>
                  </Text>
                </Box>
                <div className='mt-1.5 h-1.5 w-full rounded-full bg-surface-muted ring-1 ring-inset ring-line'>
                  <div
                    className='h-1.5 rounded-full transition-[width] duration-500'
                    style={{
                      width: `${share}%`,
                      background: partnerTypeHex(type),
                    }}
                  />
                </div>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
};

export default PartnerMixCard;
