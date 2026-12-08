import { Box, Button, UnstyledButton } from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import type {
  EmployeeDocKind,
  ProfileDocument,
  ProfilePayload,
} from '../../api/employeeProfile';
import {
  DOCUMENT_KIND_HINT,
  DOCUMENT_KIND_LABEL,
  longDay,
} from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { DocRow, ViewAction } from '.';
import { ACTION, uploadedLine } from './docText';

// Board 6, "Dokumentet": "N nga M · K mungon", one row per required paper
// (the annexes after the contract), the other papers below, and the last
// change with "Shiko historikun" (owners).

export const DocumentsTab = ({
  profile,
  onUpload,
  onHistory,
  onCancel,
  onNewContract,
}: {
  profile: ProfilePayload;
  onUpload: (kind?: EmployeeDocKind) => void;
  onHistory: () => void;
  onCancel: (target: CancelTarget) => void;
  onNewContract: () => void;
}) => {
  const docs = profile.documents!;
  const { can } = profile;
  const percent = docs.total ? Math.round((docs.done / docs.total) * 100) : 100;
  const canCancel = can.seeAudit; // owners
  const contract = profile.employment.contract;

  const subOf = (
    kind: EmployeeDocKind,
    newest: ProfileDocument | undefined,
  ) => {
    if (kind === 'KONTRATE' && contract?.number) {
      return [contract.number, contract.signedOn && longDay(contract.signedOn)]
        .filter(Boolean)
        .join(' · ');
    }
    if (kind === 'DIPLOME' && profile.personal?.education[0]) {
      const ed = profile.personal.education[0];
      return [ed.degree, ed.field].filter(Boolean).join(' · ');
    }
    if (kind === 'ANEKS' && newest) {
      return newest.note ?? longDay(newest.uploadedAt.slice(0, 10));
    }
    return DOCUMENT_KIND_HINT[kind] ?? newest?.note ?? null;
  };

  return (
    <Box className='flex flex-col gap-5'>
      <Box
        component='section'
        aria-labelledby='dk-title'
        className='rounded-card-sm border border-line bg-surface px-[26px] pb-3 pt-6'
      >
        <Box className='mb-3.5 flex flex-wrap items-center gap-x-5 gap-y-3'>
          <Box component='h2' id='dk-title' className='m-0 text-lg font-bold'>
            Dokumentet
          </Box>
          {docs.total > 0 && (
            <Box className='flex flex-[1_1_240px] items-center gap-3'>
              <Box
                role='img'
                aria-label={`${docs.done} nga ${docs.total} dokumente`}
                className='h-2 max-w-[240px] flex-1 overflow-hidden rounded bg-surface-sunken'
              >
                <Box
                  className='h-2 rounded bg-primary'
                  style={{ width: `${percent}%` }}
                />
              </Box>
              <Box
                component='span'
                className='text-[13.5px] font-semibold text-secondary'
              >
                {docs.done} nga {docs.total}
                {docs.missing > 0 && ` · ${docs.missing} mungon`}
              </Box>
            </Box>
          )}
          {can.uploadDocuments && (
            <Button
              size='md'
              color='navy'
              className='ml-auto'
              leftSection={<IconUpload size={16} aria-hidden />}
              onClick={() => onUpload()}
            >
              Ngarko dokument
            </Button>
          )}
        </Box>

        {docs.rows.map((row) => {
          const newest = row.documents[0];
          const isContractPaper =
            row.kind === 'KONTRATE' || row.kind === 'ANEKS';
          return (
            <DocRow
              key={row.kind}
              name={row.kind === 'ANEKS' ? 'Anekset' : row.label}
              sub={subOf(row.kind, newest)}
              who={newest ? uploadedLine(newest) : 'Nuk është ngarkuar'}
              ok={row.present}
              action={
                row.present ? (
                  <ViewAction
                    documents={row.documents}
                    canCancel={canCancel}
                    onCancel={onCancel}
                  />
                ) : isContractPaper ? (
                  can.editContract ? (
                    <UnstyledButton className={ACTION} onClick={onNewContract}>
                      Ngarko
                    </UnstyledButton>
                  ) : (
                    <span className='min-w-[84px]' />
                  )
                ) : can.uploadDocuments ? (
                  <UnstyledButton
                    className={ACTION}
                    onClick={() => onUpload(row.kind)}
                  >
                    Ngarko
                  </UnstyledButton>
                ) : (
                  <span className='min-w-[84px]' />
                )
              }
            />
          );
        })}

        {docs.others.map((d) => (
          <DocRow
            key={d.id}
            name={DOCUMENT_KIND_LABEL[d.kind]}
            sub={d.note ?? d.name}
            who={uploadedLine(d)}
            ok
            action={
              <ViewAction
                documents={[d]}
                canCancel={canCancel}
                onCancel={onCancel}
              />
            }
          />
        ))}

        {docs.rows.length === 0 && docs.others.length === 0 && (
          <Box className='border-t border-line py-4 text-body text-secondary'>
            Ende pa dokumente.
          </Box>
        )}
      </Box>

      {can.seeAudit && (
        <Box className='flex flex-wrap items-center justify-between gap-2.5 px-1 text-[13.5px] text-secondary'>
          <span>
            {docs.lastChange
              ? `Ndryshimi i fundit në profil: ${docs.lastChange.by ?? 'Sistemi'} · ${longDay(docs.lastChange.at.slice(0, 10))} · ${docs.lastChange.detail}`
              : 'Ende pa ndryshime në profil.'}
          </span>
          <UnstyledButton
            onClick={onHistory}
            className='text-[13.5px] font-semibold text-primary-fg'
          >
            Shiko historikun
          </UnstyledButton>
        </Box>
      )}
    </Box>
  );
};
