import { Box } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import type { ProfilePayload } from '../../api/employeeProfile';
import { profilePath } from '../../routes';
import { attentionText } from '../../shared/profileText';
import { CardTitle, ProfileCard } from '../ui';

// Kërkon vëmendje: what needs doing about this person, most urgent first.

const DOT: Record<'warning' | 'danger' | 'primary', string> = {
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  primary: 'bg-leave-annual',
};

export const AttentionCard = ({ profile }: { profile: ProfilePayload }) => {
  const items = profile.overview?.attention ?? [];
  return (
    <ProfileCard labelledBy='ov-attention' className='pb-3'>
      <CardTitle
        id='ov-attention'
        title='Kërkon vëmendje'
        icon={IconAlertCircle}
        className='mb-1.5'
        action={
          <Box
            component='span'
            className='rounded-lg bg-surface-sunken px-2.5 py-1 text-[13px] font-bold text-secondary'
          >
            {items.length}
          </Box>
        }
      />
      {items.length === 0 ? (
        <Box className='border-t border-line py-4 text-body text-secondary'>
          Asgjë për të vendosur.
        </Box>
      ) : (
        items.map((item, i) => {
          const t = attentionText(item);
          return (
            <Link
              key={`${item.kind}-${item.documentKind ?? item.absenceId ?? item.certificateId ?? i}`}
              to={profilePath(profile.header.id, item.tab)}
              className='flex items-center gap-3.5 border-t border-line py-[15px] text-default no-underline hover:bg-surface-hover'
            >
              <Box
                component='span'
                aria-hidden
                className={cx('h-2.5 w-2.5 shrink-0 rounded-full', DOT[t.tone])}
              />
              <Box
                component='span'
                className='flex min-w-0 flex-1 flex-col gap-[3px]'
              >
                <Box component='span' className='text-body font-semibold'>
                  {t.title}
                </Box>
                <Box component='span' className='text-[13px] text-secondary'>
                  {t.sub}
                </Box>
              </Box>
              <Box
                component='span'
                className={cx(
                  'whitespace-nowrap rounded-md px-[9px] py-1 text-xs font-bold',
                  TONE_CLASSES[t.tone],
                )}
              >
                {t.pill}
              </Box>
              <Box
                component='span'
                className='whitespace-nowrap text-[13.5px] font-semibold text-primary-fg'
              >
                {t.action}
              </Box>
            </Link>
          );
        })
      )}
    </ProfileCard>
  );
};
