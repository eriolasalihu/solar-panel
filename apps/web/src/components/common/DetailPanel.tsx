import { ActionIcon, Anchor, Box, Text, Title } from '@mantine/core';
import { IconArrowLeft, IconX } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type DetailPanelProps = {
  /** A photo or icon tile, about 48px. */
  media?: ReactNode;
  title: string;
  /** Makes the title a link to the item's own page. */
  titleTo?: string;
  /** One line under the title: code, status pill, supplier… */
  meta?: ReactNode;
  /** Before the close button, e.g. a MoreActionsMenu. */
  actions?: ReactNode;
  onClose: () => void;
  /** The body: CardTabs, or content in a padded Box. */
  children: ReactNode;
};

/**
 * The right side of a MasterDetail: the item's header (media, title, a
 * meta line, close) then its body (usually CardTabs), which scrolls on
 * its own. On phones the close button is a back arrow to the list.
 */
const DetailPanel = ({
  media,
  title,
  titleTo,
  meta,
  actions,
  onClose,
  children,
}: DetailPanelProps) => (
  <Box component='article' className='flex min-h-0 min-w-0 flex-1 flex-col'>
    <Box className='flex shrink-0 items-center gap-4 border-b border-line p-4'>
      <ActionIcon
        variant='subtle'
        size='md'
        onClick={onClose}
        aria-label='Kthehu te lista'
        className='lg:hidden'
      >
        <IconArrowLeft size={18} />
      </ActionIcon>
      {media && <Box className='shrink-0'>{media}</Box>}
      <Box className='min-w-0 flex-1'>
        <Title
          order={3}
          className='truncate text-lg font-semibold text-default'
        >
          {titleTo ? (
            <Anchor
              component={Link}
              to={titleTo}
              inherit
              className='text-inherit'
            >
              {title}
            </Anchor>
          ) : (
            title
          )}
        </Title>
        {meta && (
          <Text
            component='div'
            className='mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary'
          >
            {meta}
          </Text>
        )}
      </Box>
      <Box className='flex shrink-0 items-center gap-2'>
        {actions}
        <ActionIcon
          variant='subtle'
          size='md'
          onClick={onClose}
          aria-label='Mbyll'
          className='hidden lg:flex'
        >
          <IconX size={18} />
        </ActionIcon>
      </Box>
    </Box>
    <Box className='min-h-0 flex-1 overflow-y-auto'>{children}</Box>
  </Box>
);

export default DetailPanel;
