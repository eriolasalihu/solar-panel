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
 * its own. On phones the close button is a back arrow to the list, the
 * row aligns to the top and the title gets two lines before it cuts.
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
    <Box className='flex shrink-0 items-start gap-3 border-b border-line p-4 sm:items-center sm:gap-4'>
      <ActionIcon
        variant='subtle'
        size='md'
        onClick={onClose}
        aria-label='Kthehu te lista'
        className='-ml-1 mt-1 shrink-0 sm:mt-0 lg:hidden'
      >
        <IconArrowLeft size={18} />
      </ActionIcon>
      {media && <Box className='shrink-0'>{media}</Box>}
      <Box className='min-w-0 flex-1'>
        <Title
          order={3}
          className='text-base font-semibold leading-snug text-default max-sm:line-clamp-2 sm:truncate sm:text-lg'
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
            className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-secondary'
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
