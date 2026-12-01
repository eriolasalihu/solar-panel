import {
  Anchor,
  Box,
  Button,
  FileButton,
  Select,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  IconFileAlert,
  IconFileText,
  IconFolder,
  IconUpload,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  cx,
  DpTable,
  EmptyState,
  FormModal,
  IconTile,
  SectionHeader,
} from '@/components/common';
import type { TableHeader } from '@/interfaces';
import { apiFileUrl } from '@/utils';
import type {
  DocumentType,
  FinanceDocument,
  MissingDocument,
} from '../api/types';
import {
  DOCUMENT_TYPE,
  formatCents,
  formatFinanceDate,
  formatFinanceMonth,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import {
  useCancelDocument,
  useFinanceDocuments,
  useLinkDocument,
  useMissingDocuments,
  useUploadFinanceDocument,
} from '../queries';
import { billPath, contractPath, loanPath } from './text';
import { ListToolbar, TwoLines } from './ui';

const TYPES = Object.entries(DOCUMENT_TYPE) as [DocumentType, string][];

const RULES: [string, string][] = [
  ['Një skedar, një vend', 'i lidhur me regjistrimin'],
  ['Fshirja', 'e ndaluar: një skedar i gabuar anulohet me shënim'],
  ['Kush e sheh', 'pronarët dhe Financa'],
  ['Afati i ruajtjes', 'të paktën 6 vjet'],
  ['Lidhja e skedarit', 'e nënshkruar, skadon pas 12 orësh'],
];

/** The type a "Mungojnë" upload gets, and the Mungojnë rows shown before "Shfaq". */
const MISSING_TYPE: Record<string, DocumentType> = {
  client_invoice: 'CLIENT_INVOICE',
  contract: 'CONTRACT',
  bill: 'BILL',
  loan: 'LOAN_PLAN',
};
const MISSING_SHOWN = 6;

const monthOf = (d: FinanceDocument) => (d.docDate ?? d.createdAt).slice(0, 7);

/** Dokumentet (8.11): every finance file, the "Mungojnë" list. */
const DocumentsTab = () => {
  const can = useFinanceCan();
  const navigate = useNavigate();
  const [type, setType] = useState<DocumentType | null>(null);
  const [search, setSearch] = useState('');
  const [project, setProject] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [allMissing, setAllMissing] = useState(false);
  const { data: docs = [], isLoading, isError } = useFinanceDocuments();
  const { data: missing = [] } = useMissingDocuments();
  const [uploading, setUploading] = useState<{
    file: File;
    missing?: MissingDocument;
  } | null>(null);
  const [cancelling, setCancelling] = useState<FinanceDocument | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of docs) m.set(d.type, (m.get(d.type) ?? 0) + 1);
    return m;
  }, [docs]);
  const projects = useMemo(
    () =>
      [...new Set(docs.map((d) => d.projectTitle).filter(Boolean))]
        .sort()
        .map((t) => ({ value: t!, label: t! })),
    [docs],
  );
  const months = useMemo(
    () =>
      [...new Set(docs.map(monthOf))]
        .sort()
        .reverse()
        .map((m) => ({ value: m, label: formatFinanceMonth(m) })),
    [docs],
  );
  const shown = docs.filter(
    (d) =>
      (!type || d.type === type) &&
      (!project || d.projectTitle === project) &&
      (!month || monthOf(d) === month) &&
      (!search.trim() ||
        d.fileName.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const headers: TableHeader<FinanceDocument>[] = [
    {
      key: 'fileName',
      label: 'Dokumenti',
      render: (d) => (
        <Box className='flex items-center gap-2'>
          <IconFileText
            size={18}
            aria-hidden
            className='shrink-0 text-secondary'
          />
          <Anchor
            href={apiFileUrl(d.url)}
            target='_blank'
            rel='noreferrer'
            className='text-sub font-bold'
          >
            {d.fileName}
          </Anchor>
        </Box>
      ),
    },
    {
      key: 'type',
      label: 'Lloji dhe lidhja',
      render: (d) => (
        <TwoLines
          title={DOCUMENT_TYPE[d.type] ?? d.type}
          sub={
            d.links.length
              ? d.links
                  .map((l) => l.label ?? `${l.recordType} #${l.recordId}`)
                  .join(' · ')
              : 'pa lidhje'
          }
        />
      ),
    },
    {
      key: 'project',
      label: 'Projekti',
      render: (d) => d.projectTitle ?? '—',
    },
    {
      key: 'docDate',
      label: 'Data',
      render: (d) =>
        formatFinanceDate(d.docDate ?? d.createdAt.slice(0, 10), false),
    },
    {
      key: 'amount',
      label: 'Shuma',
      className: 'text-right',
      render: (d) => (d.amountCents == null ? '—' : formatCents(d.amountCents)),
    },
    {
      key: 'uploadedBy',
      label: 'Ngarkoi',
      render: (d) => d.uploadedByName ?? '—',
    },
  ];
  const missingShown = allMissing ? missing : missing.slice(0, MISSING_SHOWN);

  const openMissing = (m: (typeof missing)[number]) => {
    const to: Record<string, string> = {
      FinanceContract: contractPath(m.recordId),
      FinanceBill: billPath(m.recordId),
      FinanceLoan: loanPath(m.recordId),
    };
    void navigate(to[m.recordType] ?? '/finance?tab=klientet');
  };

  return (
    <>
      <Box className='grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'>
        <Card padding='lg'>
          <SectionHeader
            title={`Mungojnë · ${missing.length}`}
            description='Çdo faturë, kontratë dhe kredi duhet ta ketë letrën e vet'
            order={3}
            size='sm'
            className='mb-2'
          />
          {missing.length === 0 ? (
            <EmptyState compact icon={IconFileText}>
              Asgjë nuk mungon.
            </EmptyState>
          ) : (
            <Box className='divide-y divide-line'>
              {missingShown.map((m) => (
                <Box
                  key={`${m.recordType}:${m.recordId}`}
                  className='flex items-center gap-3 py-2.5'
                >
                  <IconTile icon={IconFileAlert} tone='warning' size='sm' />
                  <Box className='min-w-0 flex-1'>
                    <Text className='text-sub font-bold text-default'>
                      {m.title}
                    </Text>
                    <Text className='text-caption text-secondary'>
                      {[
                        m.detail,
                        m.amountCents != null
                          ? formatCents(m.amountCents)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Box>
                  <Box className='flex shrink-0 gap-1'>
                    <Button
                      size='compact-sm'
                      variant='subtle'
                      color='neutral'
                      onClick={() => openMissing(m)}
                    >
                      Hap
                    </Button>
                    {can.writeInvoices && (
                      <FileButton
                        onChange={(file) =>
                          file && setUploading({ file, missing: m })
                        }
                        accept='application/pdf,image/*,.xlsx,.xls,.csv'
                      >
                        {(props) => (
                          <Button
                            {...props}
                            size='compact-sm'
                            variant='light'
                            leftSection={<IconUpload size={14} />}
                          >
                            Ngarko
                          </Button>
                        )}
                      </FileButton>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
          {missing.length > MISSING_SHOWN && (
            <Button
              variant='subtle'
              size='compact-sm'
              className='mt-2'
              onClick={() => setAllMissing((v) => !v)}
            >
              {allMissing
                ? 'Shfaq më pak'
                : `Shfaq të gjitha (${missing.length})`}
            </Button>
          )}
        </Card>
        <Card padding='lg'>
          <SectionHeader
            title='Si ruhen'
            order={3}
            size='sm'
            className='mb-2'
          />
          <Box className='divide-y divide-line'>
            {RULES.map(([label, value]) => (
              <Box
                key={label}
                className='flex justify-between gap-3 py-2 text-sub'
              >
                <span className='text-secondary'>{label}</span>
                <span className='text-right font-semibold text-default'>
                  {value}
                </span>
              </Box>
            ))}
          </Box>
        </Card>
      </Box>

      <Box className='mt-5 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]'>
        <Card padding='sm' className='self-start'>
          <Text className='mb-2 px-2 pt-1 text-lead font-bold text-default'>
            Lloji
          </Text>
          {[[null, 'Të gjitha'] as const, ...TYPES].map(([value, label]) => (
            <UnstyledButton
              key={value ?? 'all'}
              onClick={() => setType(value)}
              className={cx(
                'flex w-full items-center gap-2 rounded-control px-2 py-2 text-sub',
                type === value
                  ? 'bg-primary-soft font-bold text-primary-fg'
                  : 'text-default hover:bg-surface-hover',
              )}
            >
              <IconFolder size={16} aria-hidden />
              <span className='flex-1'>{label}</span>
              <span className='text-caption text-secondary'>
                {value ? (counts.get(value) ?? 0) : docs.length}
              </span>
            </UnstyledButton>
          ))}
        </Card>

        <Box className='min-w-0'>
          <ListToolbar
            space='none'
            filters={
              <>
                <Select
                  aria-label='Projekti'
                  placeholder='Projekti'
                  clearable
                  searchable
                  data={projects}
                  value={project}
                  onChange={setProject}
                  className='w-full sm:w-[190px]'
                />
                <Select
                  aria-label='Muaji'
                  placeholder='Muaji'
                  clearable
                  data={months}
                  value={month}
                  onChange={setMonth}
                  className='w-full sm:w-[150px]'
                />
              </>
            }
            search={search}
            onSearch={setSearch}
            searchLabel='Kërko emrin e skedarit'
            action={
              can.writeInvoices && (
                <FileButton
                  onChange={(file) => file && setUploading({ file })}
                  accept='application/pdf,image/*,.xlsx,.xls,.csv'
                >
                  {(props) => (
                    <Button {...props} leftSection={<IconUpload size={18} />}>
                      Ngarko dokument
                    </Button>
                  )}
                </FileButton>
              )
            }
          />
          <DpTable
            headers={headers}
            data={shown}
            getRowKey={(d) => d.id}
            loading={isLoading}
            minWidth={880}
            emptyText={
              isError
                ? 'Dokumentet nuk u ngarkuan. Rifreskoni faqen.'
                : docs.length === 0
                  ? 'Asnjë dokument ende.'
                  : 'Asnjë dokument nuk përputhet me filtrin'
            }
            rowActions={(d) =>
              can.writeInvoices ? (
                <Button
                  size='compact-xs'
                  variant='subtle'
                  color='neutral'
                  onClick={() => setCancelling(d)}
                >
                  Anulo
                </Button>
              ) : null
            }
          />
        </Box>
      </Box>

      <UploadModal
        key={
          uploading
            ? `${uploading.file.name}:${uploading.missing?.recordId ?? ''}`
            : 'none'
        }
        file={uploading?.file ?? null}
        missing={uploading?.missing}
        onClose={() => setUploading(null)}
      />
      <CancelModal doc={cancelling} onClose={() => setCancelling(null)} />
    </>
  );
};

const UploadModal = ({
  file,
  missing,
  onClose,
}: {
  file: File | null;
  /** From a "Mungojnë" row: the file is linked to that record. */
  missing?: MissingDocument;
  onClose: () => void;
}) => {
  const upload = useUploadFinanceDocument();
  const link = useLinkDocument();
  const [type, setType] = useState<DocumentType>(
    (missing && MISSING_TYPE[missing.kind]) ?? 'OTHER',
  );
  const save = () => {
    if (!file) return;
    upload.mutate(
      { file, type },
      {
        onSuccess: (doc) => {
          if (!missing) {
            onClose();
            return;
          }
          link.mutate(
            {
              id: doc.id,
              recordType: missing.recordType,
              recordId: missing.recordId,
            },
            { onSuccess: onClose },
          );
        },
      },
    );
  };
  return (
    <FormModal
      opened={file != null}
      onClose={onClose}
      title='Ngarko dokument'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Ngarko'
      loading={upload.isPending || link.isPending}
    >
      <Text className='text-sub text-secondary'>
        {file?.name}
        {missing ? ` · për: ${missing.detail ?? missing.title}` : ''}
      </Text>
      <Select
        label='Lloji'
        allowDeselect={false}
        data={TYPES.map(([value, label]) => ({ value, label }))}
        value={type}
        onChange={(v) => v && setType(v as DocumentType)}
      />
    </FormModal>
  );
};

const CancelModal = ({
  doc,
  onClose,
}: {
  doc: FinanceDocument | null;
  onClose: () => void;
}) => {
  const cancel = useCancelDocument();
  const [note, setNote] = useState('');
  const save = () =>
    doc &&
    cancel.mutate(
      { id: doc.id, note: note.trim() },
      {
        onSuccess: () => {
          setNote('');
          onClose();
        },
      },
    );
  return (
    <FormModal
      opened={doc != null}
      onClose={onClose}
      title='Anulo dokumentin'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Anulo dokumentin'
      submitColor='danger'
      cancelLabel='Mbylle'
      loading={cancel.isPending}
      disabled={!note.trim()}
    >
      <Text className='text-sub text-secondary'>
        «{doc?.fileName}» nuk fshihet: mbetet në arkiv si i anuluar, me shënimin
        tënd.
      </Text>
      <TextInput
        label='Pse anulohet'
        withAsterisk
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default DocumentsTab;
