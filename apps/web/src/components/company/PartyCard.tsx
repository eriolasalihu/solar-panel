import { ActionIcon, Box, Menu, Text } from '@mantine/core';
import { IconDots, IconPencil, IconTrash } from '@tabler/icons-react';

import { Card, PersonAvatar } from '@/components/common';
import { type IExternalParty } from '@/interfaces';

const PartyCard = ({
  party,
  onEdit,
  onDelete,
}: {
  party: IExternalParty;
  onEdit: () => void;
  onDelete: () => void;
}) => (
  <Card padding='sm' className='flex items-start gap-3'>
    <Box className='min-w-0 flex-1'>
      <Text className='truncate text-sm font-semibold text-default'>
        {party.name}
      </Text>
      {party.description && (
        <Text className='truncate text-xs text-secondary'>
          {party.description}
        </Text>
      )}
      <Box className='mt-2 flex items-center gap-1.5 text-xs text-secondary'>
        <PersonAvatar person={party.managedBy} size={20} />
        {party.managedBy
          ? `Menaxhohet nga ${party.managedBy.fullName}`
          : 'Askush nuk e menaxhon'}
      </Box>
    </Box>
    <Menu position='bottom-end' withinPortal>
      <Menu.Target>
        <ActionIcon
          variant='subtle'
          color='neutral'
          size='sm'
          aria-label={`Veprime për ${party.name}`}
        >
          <IconDots size={14} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPencil size={14} />} onClick={onEdit}>
          Ndrysho
        </Menu.Item>
        <Menu.Item
          color='danger'
          leftSection={<IconTrash size={14} />}
          onClick={onDelete}
        >
          Fshi
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  </Card>
);

export default PartyCard;
