import { Skeleton, Stack } from '@mantine/core';
import type { ReactNode } from 'react';
import Callout from './Callout';
import EmptyState from './EmptyState';

type LoadStateProps = {
  loading?: boolean;
  /** e.g. 'Kërkesat nuk u ngarkuan. Kontrolloni internetin…' */
  error?: string | null;
  /** Shown instead of the content when there is nothing to list. */
  empty: ReactNode | null;
  /** Skeleton rows while loading. */
  rows?: number;
  children: ReactNode;
};

/**
 * Loading, failed or empty — or the content. Every block says plainly why
 * it shows nothing.
 */
const LoadState = ({
  loading = false,
  error = null,
  empty,
  rows = 3,
  children,
}: LoadStateProps) => {
  if (loading) {
    return (
      <Stack gap='sm' aria-busy='true' aria-label='Duke u ngarkuar'>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} height={56} radius='md' />
        ))}
      </Stack>
    );
  }
  if (error) {
    return (
      <Callout tone='danger' role='alert'>
        {error}
      </Callout>
    );
  }
  if (empty) {
    return typeof empty === 'string' ? (
      <EmptyState compact>{empty}</EmptyState>
    ) : (
      empty
    );
  }
  return children;
};

export default LoadState;
