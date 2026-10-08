import { Box } from '@mantine/core';
import { useId, type ReactNode } from 'react';
import { SectionHeader } from '@/components/common';

type EngineerSectionProps = {
  /** In sentence case: "Agjenda e ditës", "Pret nga ty". */
  title: string;
  action?: ReactNode;
  id?: string;
  children: ReactNode;
};

/** A titled block of a screen; every block keeps the same gap above. */
const EngineerSection = ({
  title,
  action,
  id,
  children,
}: EngineerSectionProps) => {
  const headingId = useId();
  return (
    <Box
      component='section'
      id={id}
      aria-labelledby={headingId}
      className='mt-8 scroll-mt-24'
    >
      <SectionHeader
        id={headingId}
        title={title}
        action={action}
        className='mb-3'
      />
      {children}
    </Box>
  );
};

export default EngineerSection;
