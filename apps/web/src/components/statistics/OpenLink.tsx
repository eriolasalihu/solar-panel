import { ActionIcon, Tooltip } from '@mantine/core';
import { IconArrowUpRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';

/** The round ↗ in a card's corner: opens the full list behind the card. */
const OpenLink = ({ to, label }: { to: string; label: string }) => (
  <Tooltip label={label}>
    <ActionIcon
      component={Link}
      to={to}
      variant='default'
      size={34}
      radius='xl'
      aria-label={label}
    >
      <IconArrowUpRight size={17} />
    </ActionIcon>
  </Tooltip>
);

export default OpenLink;
