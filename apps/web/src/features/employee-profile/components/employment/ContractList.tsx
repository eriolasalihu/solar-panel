import { ActionIcon, Box, Tooltip } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { longDay } from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { FileTile } from '../ui';
import type { ProfileContractRow } from '../../api/employeeProfile';

// Kontratat dhe anekset: every contract and annex, the cancelled ones
// struck through (nothing is deleted, A-2).

export const ContractList = ({
  rows,
  canEdit,
  onCancel,
}: {
  rows: ProfileContractRow[];
  canEdit: boolean;
  onCancel: (target: CancelTarget) => void;
}) => (
  <>
    <Box
      component='h3'
      className='mb-2.5 mt-5 text-[13px] font-bold text-secondary'
    >
      Kontratat dhe anekset
    </Box>
    {rows.map((row) => {
      const title =
        row.kind === 'ANNEX'
          ? `Aneks${row.note ? `: ${row.note}` : ''}`
          : `Kontrata e punës${row.number ? ` ${row.number}` : ''}`;
      const sub = [
        row.kind === 'CONTRACT' && row.number,
        longDay(row.startsOn),
        row.createdBy && `shtoi ${row.createdBy}`,
      ]
        .filter(Boolean)
        .join(' · ');
      if (row.cancelled) {
        return (
          <Box
            key={row.id}
            className='mt-2 rounded-xl border border-dashed border-line px-4 py-3 text-sub text-tertiary'
          >
            <s>{title}</s> · anuluar
            {row.cancelled.note ? `: ${row.cancelled.note}` : ''}
          </Box>
        );
      }
      return row.document ? (
        <FileTile
          key={row.id}
          document={row.document}
          title={title}
          sub={sub}
        />
      ) : (
        <Box
          key={row.id}
          className='mt-2 flex items-center gap-3.5 rounded-xl border border-line bg-surface-muted px-4 py-3'
        >
          <Box
            component='span'
            className='flex min-w-0 flex-1 flex-col gap-0.5'
          >
            <Box component='span' className='text-body font-semibold'>
              {title}
            </Box>
            <Box component='span' className='text-caption text-secondary'>
              {sub} · pa skedar
            </Box>
          </Box>
          {canEdit && row.kind === 'ANNEX' && (
            <Tooltip label='Anulo aneksin'>
              <ActionIcon
                variant='subtle'
                color='neutral'
                aria-label={`Anulo ${title}`}
                onClick={() =>
                  onCancel({ what: 'contract', id: row.id, name: title })
                }
              >
                <IconX size={16} />
              </ActionIcon>
            </Tooltip>
          )}
        </Box>
      );
    })}
  </>
);
