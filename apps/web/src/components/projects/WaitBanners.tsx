import {
  Anchor,
  Box,
  Button,
  Collapse,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUpdateDependency } from '@/api/queries';
import { TONE_CLASSES, type Tone } from '@/config';
import type { IWaitItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';

/** More banners than this: the first ones show, the rest fold under them. */
const SHOWN = 2;

/** How long a wait has run: grey, amber from a week, red from two. */
const ageTone = (days: number): Tone =>
  days >= 14 ? 'danger' : days >= 7 ? 'warning' : 'neutral';

// Side by side and sharing the width on a phone, at their own width
// beside the words on a wide screen (as on "Pret nga ti").
const BUTTON = {
  size: 'md',
  mih: 44,
  className: 'shrink-0 max-xl:flex-1',
} as const;

/**
 * One thing we wait for from someone else (KEDS, a client, a colleague),
 * as a banner like "Pret nga ti": who, what, for which project and since
 * how long, then "Shiko projektin" and, for a Pritje, "U zgjidh".
 */
const WaitBanner = ({ wait }: { wait: IWaitItem }) => {
  const resolve = useUpdateDependency();
  return (
    <Box className='flex flex-col gap-4 rounded-card bg-primary-soft p-[18px] sm:p-7 xl:flex-row xl:items-center xl:gap-6'>
      <Box className='min-w-0 flex-1'>
        <Text className='text-label uppercase tracking-label text-secondary sm:text-sub sm:font-normal sm:normal-case sm:tracking-normal'>
          Në pritje · {wait.who}
        </Text>
        <Text className='mt-1 break-words text-title tracking-tightest text-default first-letter:uppercase sm:text-[24px] sm:font-extrabold sm:leading-tight'>
          {wait.what}
        </Text>
        <Box className='mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sub sm:text-body'>
          <Anchor
            component={Link}
            to={projectPath(wait.project.id)}
            className='font-bold text-primary-fg'
          >
            {wait.project.title}
          </Anchor>
          <span
            className={`rounded-full px-[9px] py-0.5 text-xs font-bold tabular-nums ring-1 ${TONE_CLASSES[ageTone(wait.days)]}`}
          >
            {wait.days === 0
              ? 'pret që sot'
              : `pret ${pluralize(wait.days, 'ditë', 'ditë')}`}
          </span>
        </Box>
      </Box>
      <Box className='flex gap-2.5 xl:shrink-0'>
        <Button
          component={Link}
          to={projectPath(wait.project.id)}
          variant='default'
          {...BUTTON}
        >
          Shiko projektin
        </Button>
        {wait.source === 'DEPENDENCY' && (
          <Button
            loading={resolve.isPending}
            onClick={() =>
              resolve.mutate({ id: wait.id, payload: { resolved: true } })
            }
            aria-label={`U zgjidh: ${wait.who} · ${wait.what}`}
            leftSection={<IconCheck size={18} aria-hidden />}
            {...BUTTON}
          >
            U zgjidh
          </Button>
        )}
      </Box>
    </Box>
  );
};

/**
 * "Në pritje": what we wait for from others, the longest wait first, each
 * as its own banner under "Pret nga ti". Two show; the rest fold under
 * "+ n të tjera". Hidden when nobody is waited on.
 */
const WaitBanners = ({ waits }: { waits: IWaitItem[] }) => {
  const [open, setOpen] = useState(false);
  if (waits.length === 0) return null;
  const sorted = [...waits].sort((a, b) => b.days - a.days);
  const rest = sorted.slice(SHOWN);
  const banner = (wait: IWaitItem) => (
    <li key={wait.key}>
      <WaitBanner wait={wait} />
    </li>
  );
  return (
    <Box component='section' aria-label='Në pritje'>
      <Box component='ul' className='flex flex-col gap-3'>
        {sorted.slice(0, SHOWN).map(banner)}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box component='ul' className='mt-3 flex flex-col gap-3'>
              {rest.map(banner)}
            </Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-control bg-primary-soft px-3 text-sub font-bold text-primary-fg hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={16}
              aria-hidden
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
            {open
              ? 'Më pak'
              : rest.length === 1
                ? '+ 1 tjetër'
                : `+ ${rest.length} të tjera`}
          </UnstyledButton>
        </>
      )}
    </Box>
  );
};

export default WaitBanners;
