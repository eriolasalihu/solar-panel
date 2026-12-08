import { Box, UnstyledButton } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import { TONE_CLASSES, type Tone } from '@/config';
import { apiFileUrl } from '@/utils';
import type { ProfileDocument } from '../api/employeeProfile';

// The profile's pieces, as drawn on the canvas boards: white cards with a
// thin line, label/value rows, small square pills, file tiles.

export const ProfileCard = ({
  children,
  className,
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) => (
  <Box
    component='section'
    aria-labelledby={labelledBy}
    className={cx(
      'min-w-0 rounded-card-sm border border-line bg-surface px-[26px] py-6',
      className,
    )}
  >
    {children}
  </Box>
);

/** A card's title row: icon and heading left, one action right. */
export const CardTitle = ({
  id,
  title,
  icon: TitleIcon,
  action,
  className = 'mb-2',
}: {
  id?: string;
  title: string;
  icon?: Icon;
  action?: ReactNode;
  className?: string;
}) => (
  <Box className={cx('flex items-center justify-between gap-3', className)}>
    <Box
      component='h2'
      id={id}
      className='m-0 flex items-center gap-2.5 text-lg font-bold text-default'
    >
      {TitleIcon && (
        <TitleIcon
          size={20}
          stroke={1.8}
          className='text-primary'
          aria-hidden
        />
      )}
      {title}
    </Box>
    {action}
  </Box>
);

/** "Ndrysho", "Të gjitha": a quiet blue word. */
export const TextAction = ({
  children,
  onClick,
  to,
  label,
}: {
  children: ReactNode;
  onClick?: () => void;
  to?: string;
  /** For screen readers, when the word alone is vague. */
  label?: string;
}) => {
  const className =
    'inline-flex min-h-[44px] items-center px-3 text-sm font-semibold text-primary-fg hover:text-navy-fg';
  return to ? (
    <Link to={to} className={className} aria-label={label}>
      {children}
    </Link>
  ) : (
    <UnstyledButton onClick={onClick} className={className} aria-label={label}>
      {children}
    </UnstyledButton>
  );
};

/** One "label — value (sub) [pill]" row. */
export const FactRow = ({
  label,
  value,
  sub,
  pill,
  last = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  pill?: ReactNode;
  last?: boolean;
}) => (
  <Box
    className={cx(
      'flex flex-wrap items-center gap-x-4 gap-y-1 py-[13px] text-body',
      !last && 'border-b border-line',
    )}
  >
    <Box component='span' className='shrink-0 basis-[180px] text-secondary'>
      {label}
    </Box>
    <Box component='span' className='font-semibold text-default'>
      {value}
    </Box>
    {sub && (
      <Box component='span' className='text-sm text-secondary'>
        {sub}
      </Box>
    )}
    {pill}
  </Box>
);

/** "Edhe 83 ditë", "Në rregull", "Mungon": a small square pill. */
export const SquarePill = ({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) => (
  <Box
    component='span'
    className={cx(
      'whitespace-nowrap rounded-md px-2 py-[3px] text-xs font-bold',
      TONE_CLASSES[tone],
      className,
    )}
  >
    {children}
  </Box>
);

/** A quiet value for something not filled in yet. */
export const Empty = ({
  children = 'Pa plotësuar',
}: {
  children?: ReactNode;
}) => (
  <Box component='span' className='font-normal text-tertiary'>
    {children}
  </Box>
);

/** The file tile ("PDF · Kontrata e punës.pdf · Hap"), opened by a signed link. */
export const FileTile = ({
  document,
  title,
  sub,
}: {
  document: ProfileDocument;
  title?: string;
  sub?: ReactNode;
}) => {
  const isPdf = document.mimeType === 'application/pdf';
  return (
    <a
      href={apiFileUrl(document.url)}
      target='_blank'
      rel='noreferrer'
      className='mt-2 flex items-center gap-3.5 rounded-xl border border-line bg-surface-muted px-4 py-3 text-default no-underline hover:bg-surface-hover'
    >
      <Box
        component='span'
        aria-hidden
        className={cx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold',
          isPdf ? TONE_CLASSES.danger : TONE_CLASSES.primary,
        )}
      >
        {isPdf
          ? 'PDF'
          : (document.name.split('.').pop() ?? 'DOC').toUpperCase().slice(0, 4)}
      </Box>
      <Box component='span' className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <Box component='span' className='truncate text-body font-semibold'>
          {title ?? document.name}
        </Box>
        {sub && (
          <Box component='span' className='text-caption text-secondary'>
            {sub}
          </Box>
        )}
      </Box>
      <Box component='span' className='text-sm font-semibold text-primary-fg'>
        Hap
      </Box>
    </a>
  );
};
