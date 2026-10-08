import { Anchor, Box } from '@mantine/core';
import { IconArrowUpRight } from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SectionHeader } from '@/components/common';

type DashboardSectionProps = {
  title: string;
  /** Adds a "Shiko të gjitha" link to the page with the full list. */
  viewAllTo?: string;
  children: ReactNode;
};

/** A titled block of the Overview, with an optional link to the full list. */
const DashboardSection = ({
  title,
  viewAllTo,
  children,
}: DashboardSectionProps) => {
  const headingId = useId();
  return (
    <Box component='section' aria-labelledby={headingId} className='min-w-0'>
      <SectionHeader
        id={headingId}
        title={title}
        size='sm'
        className='mb-2'
        action={
          viewAllTo && (
            <Anchor
              component={Link}
              to={viewAllTo}
              className='inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-primary-fg'
            >
              Shiko të gjitha <IconArrowUpRight size={16} aria-hidden />
            </Anchor>
          )
        }
      />
      {children}
    </Box>
  );
};

export default DashboardSection;
