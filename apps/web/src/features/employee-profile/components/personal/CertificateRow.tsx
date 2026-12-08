import { ActionIcon, Box, Button, Tooltip } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { apiFileUrl } from '@/utils';
import type { ProfileCan, ProfileCertificate } from '../../api/employeeProfile';
import {
  CERTIFICATE_LOOK,
  daysLeftText,
  longDay,
} from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { SquarePill } from '../ui';

/** "Vlen deri më 3 mars 2027 · 21 ditë · pa konfirmuar". */
const certificateLine = (c: ProfileCertificate) =>
  [
    c.expiresOn
      ? c.state === 'SKADUAR'
        ? `Skadoi më ${longDay(c.expiresOn)}`
        : `Vlen deri më ${longDay(c.expiresOn)}`
      : 'Pa afat',
    c.state === 'SKADON' && daysLeftText(c.days!),
    !c.confirmed && 'pa konfirmuar',
    !c.document && 'pa skedar',
  ]
    .filter(Boolean)
    .join(' · ');

/** One certificate: its state, and Ngarko të renë / Konfirmo / Anulo. */
export const CertificateRow = ({
  c,
  can,
  onAddCertificate,
  onConfirm,
  onCancel,
}: {
  c: ProfileCertificate;
  can: ProfileCan;
  onAddCertificate: (name?: string) => void;
  onConfirm: (id: number) => void;
  onCancel: (target: CancelTarget) => void;
}) => {
  const look = CERTIFICATE_LOOK[c.state];
  return (
    <Box className='flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-line py-[15px]'>
      <Box
        component='span'
        className='flex min-w-0 flex-[1_1_220px] flex-col gap-[3px]'
      >
        <Box component='span' className='text-[14.5px] font-semibold'>
          {c.document ? (
            <a
              href={apiFileUrl(c.document.url)}
              target='_blank'
              rel='noreferrer'
              className='text-default no-underline hover:text-primary-fg'
            >
              {c.name}
            </a>
          ) : (
            c.name
          )}
        </Box>
        <Box component='span' className='text-[13px] text-secondary'>
          {certificateLine(c)}
        </Box>
      </Box>
      <SquarePill tone={look.tone}>{look.label}</SquarePill>
      {c.due && can.addCertificate && (
        <Button size='md' color='navy' onClick={() => onAddCertificate(c.name)}>
          Ngarko të renë
        </Button>
      )}
      {!c.confirmed && can.confirmCertificate && (
        <Button size='md' variant='default' onClick={() => onConfirm(c.id)}>
          Konfirmo
        </Button>
      )}
      {can.confirmCertificate && (
        <Tooltip label='Anulo këtë certifikatë'>
          <ActionIcon
            variant='subtle'
            color='neutral'
            aria-label={`Anulo ${c.name}`}
            onClick={() =>
              onCancel({ what: 'certificate', id: c.id, name: c.name })
            }
          >
            <IconX size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </Box>
  );
};
