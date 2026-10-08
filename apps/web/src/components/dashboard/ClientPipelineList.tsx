import { Box, Text } from '@mantine/core';
import {
  EmptyState,
  ListRow,
  PersonAvatar,
  TagPill,
} from '@/components/common';
import { phaseName, phaseTone } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { formatEur, formatKw } from '@/utils';

type ClientPipelineListProps = {
  deals: IProjectListItem[];
  onOpen: (dealId: number) => void;
};

// Active projects in the client phases (5-8); a click opens the profile.
const ClientPipelineList = ({ deals, onOpen }: ClientPipelineListProps) => {
  if (deals.length === 0) {
    return (
      <EmptyState>Nuk ka projekte aktive në fazat e klientit (5–8).</EmptyState>
    );
  }
  return (
    <Box className='flex flex-col gap-2'>
      {deals.map((deal) => (
        <ListRow
          key={deal.id}
          onClick={() => onOpen(deal.id)}
          title={<span className='block truncate'>{deal.title}</span>}
          meta={<span className='block truncate'>{deal.partner.name}</span>}
          trailing={
            <Box className='flex shrink-0 items-center gap-3'>
              <Box className='hidden text-right sm:block'>
                <Text className='text-sm font-semibold text-default'>
                  {deal.valueEur == null ? '€ –' : formatEur(deal.valueEur)}
                </Text>
                <Text className='text-xs text-secondary'>
                  {deal.capacityKw == null ? '– kW' : formatKw(deal.capacityKw)}
                </Text>
              </Box>
              <TagPill
                label={phaseName(deal.phase)}
                tone={phaseTone(deal.phase)}
              />
              <PersonAvatar person={deal.manager} size={30} />
            </Box>
          }
        />
      ))}
    </Box>
  );
};

export default ClientPipelineList;
