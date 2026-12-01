import {
  Anchor,
  Box,
  Button,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
  Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCheck,
  IconCircleCheck,
  IconCircleDashed,
  IconDownload,
  IconFileText,
  IconPlus,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Callout,
  Card,
  DayInput,
  DpPageHeader,
  EmptyState,
  FormModal,
  LoadState,
  SectionHeader,
  TagPill,
} from '@/components/common';
import { apiFileUrl } from '@/utils';
import type { BillDetail } from '../api/moneyOut';
import BillMatch from '../components/BillMatch';
import HistoryCard from '../components/HistoryCard';
import { supplierPath, todayIso } from '../components/text';
import { BillPill, Money, TagChip } from '../components/ui';
import {
  formatBp,
  formatCents,
  formatFinanceDate,
  parseEuroToCents,
  READ_MARK,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useDocumentsFor, useFinanceStatus } from '../queries';
import {
  useBill,
  useBillCreditNote,
  useBillHistory,
  useBillNote,
  useCancelBill,
  useDecideBill,
} from '../queries/moneyOut';

const BILLS_TAB = '/finance?tab=faturat';

/** Fatura e marrë · kontrolli (8.5, page 11). */
const BillDetailPage = () => {
  const { id } = useParams();
  const billId = Number(id);
  const { data: status, isLoading: statusLoading } = useFinanceStatus();
  const { data, isLoading, error } = useBill(
    Number.isInteger(billId) ? billId : null,
  );
  if (!statusLoading && !status?.enabled) {
    return <Navigate to='/finance' replace />;
  }
  return (
    <LoadState
      loading={isLoading || statusLoading}
      error={error ? 'Fatura nuk u gjet ose nuk u ngarkua.' : null}
      empty={null}
      rows={5}
    >
      {data && <Detail bill={data} />}
    </LoadState>
  );
};

const CONTESTED = [
  'kontestuar',
  'pritet_note',
  'pranuar_me_diference',
  'mbyllur_me_note',
];

const Detail = ({ bill: b }: { bill: BillDetail }) => {
  const can = useFinanceCan();
  const decide = useDecideBill();
  const { data: docs = [] } = useDocumentsFor('FinanceBill', b.id);
  const { data: history = [], isLoading: historyLoading } = useBillHistory(
    b.id,
  );
  const [cancelOpen, setCancelOpen] = useState(false);
  const doc = docs.find((d) => d.type === 'BILL') ?? docs[0];
  const isContested = b.status === 'kontestuar';
  const wasContested = CONTESTED.includes(b.status);
  const readFields = b.extraction?.readFields ?? [];
  // Historia reads top to bottom, oldest first (page 11).
  const oldestFirst = [...history].sort((x, y) => x.at.localeCompare(y.at));

  const steps: { label: string; done: boolean; danger?: boolean }[] = [
    { label: 'Ngarkuar', done: Boolean(doc) },
    { label: 'Lexuar nga asistenti', done: readFields.length > 0 },
    { label: 'Konfirmuar', done: true },
    {
      label:
        b.match.result === 'over'
          ? `Përputhja · diferencë ${formatCents(b.match.differenceCents)}`
          : b.match.result === 'ok'
            ? 'Përputhja · brenda tolerancës'
            : 'Përputhja · pa krahasim',
      done: b.match.result !== 'over',
      danger: b.match.result === 'over',
    },
  ];
  if (wasContested) {
    steps.push({
      label:
        b.status === 'kontestuar'
          ? 'Vendimi · te pronarët'
          : b.status === 'pranuar_me_diference'
            ? 'Vendimi · diferenca u pranua'
            : b.status === 'pritet_note'
              ? 'Vendimi · pritet notë kreditore'
              : 'Vendimi · mbyllur me notë kreditore',
      done: b.status !== 'kontestuar',
    });
  }

  const decisionButton = (
    decision: 'ACCEPT_DIFFERENCE' | 'REQUEST_CREDIT_NOTE',
    label: string,
    variant: 'filled' | 'default',
  ) => (
    <Tooltip
      label='Vendimi është i pronarëve'
      disabled={can.decideContested}
      withArrow
    >
      <span>
        <Button
          variant={variant}
          disabled={!can.decideContested}
          loading={decide.isPending && decide.variables?.decision === decision}
          onClick={() => decide.mutate({ id: b.id, decision })}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );

  return (
    <Box className='flex flex-col gap-5'>
      <Box>
        <Button
          component={Link}
          to={BILLS_TAB}
          variant='default'
          size='compact-sm'
          leftSection={<IconArrowLeft size={16} />}
          className='mb-3'
        >
          Faturat e marra
        </Button>
        <DpPageHeader
          title={`${b.supplier?.name ?? b.legacyParty ?? 'Furnitor'} · ${b.supplierNo}`}
          description={`Data ${formatFinanceDate(b.issuedOn, false)} · ${formatCents(b.grossCents)} me TVSH`}
          aside={
            <Box className='flex flex-wrap items-center gap-2'>
              <BillPill status={b.status} />
              {isContested && (
                <>
                  {decisionButton(
                    'REQUEST_CREDIT_NOTE',
                    'Kërko notë kreditore',
                    'filled',
                  )}
                  {decisionButton(
                    'ACCEPT_DIFFERENCE',
                    'Prano diferencën',
                    'default',
                  )}
                </>
              )}
              {can.writeBills && b.status !== 'e_anuluar' && (
                <Button
                  variant='subtle'
                  color='neutral'
                  onClick={() => setCancelOpen(true)}
                >
                  Anulo
                </Button>
              )}
            </Box>
          }
        />
      </Box>

      {b.status === 'e_anuluar' && (
        <Callout tone='neutral' title='Fatura është e anuluar'>
          {b.cancelNote}
        </Callout>
      )}
      {isContested && (
        <Callout tone='danger' icon={IconAlertTriangle} title='Kontestuar'>
          Kalon tolerancën me {formatCents(b.match.differenceCents)}. Nuk
          paguhet derisa pronarët të vendosin.
        </Callout>
      )}
      {b.ibanWarning && <Callout tone='warning'>{b.ibanWarning}</Callout>}

      <Card padding='md'>
        <Box className='flex flex-wrap gap-x-5 gap-y-2' aria-label='Hapat'>
          {steps.map((s, i) => (
            <Box key={s.label} className='flex items-center gap-1.5'>
              {s.danger ? (
                <IconAlertTriangle size={16} className='text-danger-fg' />
              ) : s.done ? (
                <IconCircleCheck size={16} className='text-success-fg' />
              ) : (
                <IconCircleDashed size={16} className='text-secondary' />
              )}
              <Text className='text-sub font-semibold text-default'>
                {i + 1}. {s.label}
              </Text>
            </Box>
          ))}
        </Box>
      </Card>

      <Box className='grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]'>
        <Card padding='lg'>
          <SectionHeader
            title='Dokumenti'
            description={
              doc
                ? `Fatura e furnitorit · ${doc.mimeType.startsWith('image/') ? 'foto' : 'PDF'}`
                : undefined
            }
            order={3}
            size='sm'
            className='mb-3'
            action={
              doc ? (
                <Button
                  component='a'
                  href={apiFileUrl(doc.downloadUrl)}
                  target='_blank'
                  rel='noreferrer'
                  size='compact-sm'
                  variant='default'
                  leftSection={<IconDownload size={14} />}
                >
                  Hap
                </Button>
              ) : null
            }
          />
          {!doc ? (
            <EmptyState compact icon={IconFileText}>
              Pa skedar · ngarkoje te Dokumentet. Fatura del atje te «Mungojnë».
            </EmptyState>
          ) : doc.mimeType.startsWith('image/') ? (
            <img
              src={apiFileUrl(doc.downloadUrl)}
              alt={doc.fileName}
              className='max-h-[560px] w-full rounded-tile object-contain ring-1 ring-line'
            />
          ) : (
            <iframe
              title={doc.fileName}
              src={apiFileUrl(doc.downloadUrl)}
              className='h-[560px] w-full rounded-tile ring-1 ring-line'
            />
          )}
        </Card>
        <Fields bill={b} readFields={readFields} />
      </Box>

      <BillMatch bill={b} />

      <Box className='grid gap-5 lg:grid-cols-2'>
        <Box className='flex min-w-0 flex-col gap-5'>
          <ErzaNote bill={b} />
          <CreditNotes bill={b} />
        </Box>
        <Box className='min-w-0'>
          <HistoryCard entries={oldestFirst} loading={historyLoading} />
        </Box>
      </Box>

      <CancelModal
        billId={b.id}
        opened={cancelOpen}
        onClose={() => setCancelOpen(false)}
      />
    </Box>
  );
};

// ---------- Të dhënat e lexuara ----------

const IBAN_HELP: Record<
  'verified' | 'unverified' | 'unknown',
  { text: string; tone: 'ok' | 'warn' | 'bad' }
> = {
  verified: { text: 'I njëjtë me llogarinë e verifikuar', tone: 'ok' },
  unverified: { text: 'I furnitorit, por pa verifikuar', tone: 'warn' },
  unknown: { text: 'Ndryshe nga llogaritë e furnitorit', tone: 'bad' },
};

const HELP_CLASS = {
  ok: 'text-success-fg',
  warn: 'text-warning-fg',
  bad: 'text-danger-fg',
  muted: 'text-secondary',
} as const;

const Fields = ({
  bill: b,
  readFields,
}: {
  bill: BillDetail;
  readFields: string[];
}) => {
  // Marks only when the assistant read the file: "lexuar" on what it read,
  // "kontrollo" on what it could not. Typed by hand → no marks.
  const assisted = readFields.length > 0;
  const mark = (f: string) =>
    !assisted ? null : readFields.includes(f) ? (
      <TagPill label={READ_MARK.read} tone='success' icon={IconCheck} />
    ) : (
      <TagPill
        label={READ_MARK.check}
        tone='warning'
        icon={IconAlertTriangle}
      />
    );
  const help = (text: string, tone: keyof typeof HELP_CLASS = 'muted') => (
    <Text className={`text-caption ${HELP_CLASS[tone]}`}>{text}</Text>
  );
  const row = (
    label: string,
    value: ReactNode,
    field?: string,
    helper?: ReactNode,
  ) => (
    <Box className='py-2'>
      <Box className='flex items-center justify-between gap-2'>
        <Text className='text-caption text-secondary'>{label}</Text>
        {field ? mark(field) : null}
      </Box>
      <Box className='text-sub font-semibold text-default'>{value}</Box>
      {helper}
    </Box>
  );
  const amount = (
    label: string,
    cents: number,
    field: string,
    strong = false,
  ) => (
    <Box className='min-w-0'>
      <Box className='flex flex-wrap items-center gap-1'>
        <Text className='text-caption text-secondary'>{label}</Text>
        {mark(field)}
      </Box>
      <Money cents={cents} strong={strong} />
    </Box>
  );
  const vatPct =
    b.netCents > 0 ? Math.round((b.vatCents / b.netCents) * 10000) : null;
  const iban = b.ibanCheck ? IBAN_HELP[b.ibanCheck] : null;
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Të dhënat e lexuara'
        description={
          assisted
            ? 'Asistenti propozon, Erza konfirmon.'
            : 'Hedhur me dorë nga Erza.'
        }
        order={3}
        size='sm'
        className='mb-2'
      />
      <Box className='divide-y divide-line'>
        {row(
          'Furnitori',
          b.supplier ? (
            <Anchor component={Link} to={supplierPath(b.supplier.id)}>
              {b.supplier.name}
            </Anchor>
          ) : (
            (b.legacyParty ?? '—')
          ),
          'supplier',
          b.supplier
            ? help(
                b.supplierNui
                  ? `Gjetur në regjistër sipas numrit fiskal · NUI ${b.supplierNui}`
                  : 'Gjetur në regjistër · pa numër fiskal',
              )
            : help('Pa lidhje me regjistrin e furnitorëve', 'warn'),
        )}
        <Box className='grid grid-cols-1 gap-x-4 sm:grid-cols-2'>
          {row(
            'Numri i faturës',
            b.supplierNo,
            'supplierNo',
            b.supplier ? help('Nuk ka dublikatë') : null,
          )}
          {row(
            'Data',
            formatFinanceDate(b.issuedOn),
            'issuedOn',
            b.receivedOn
              ? help(`Erdhi më ${formatFinanceDate(b.receivedOn)}`)
              : null,
          )}
        </Box>
        <Box className='grid grid-cols-3 gap-3 py-2'>
          {amount('Shuma pa TVSH', b.netCents, 'net')}
          {amount(
            vatPct != null ? `TVSH ${formatBp(vatPct)}` : 'TVSH',
            b.vatCents,
            'vat',
          )}
          {amount('Totali', b.grossCents, 'gross', true)}
        </Box>
        {row(
          'IBAN në faturë',
          <span className='break-all'>{b.ibanOnBill ?? '—'}</span>,
          'iban',
          iban ? help(iban.text, iban.tone) : null,
        )}
        {row(
          'Ku shkon',
          <Box className='flex flex-col items-start gap-0.5'>
            <TagChip tag={b.tag} />
            <Text className='text-caption text-secondary'>
              {[b.project?.title, b.shipment?.name, b.category?.name]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Box>,
          'tag',
        )}
        {b.description && row('Përshkrimi', b.description, 'description')}
      </Box>
    </Card>
  );
};

// ---------- Shënimi i Erzës ----------

const ErzaNote = ({ bill: b }: { bill: BillDetail }) => {
  const can = useFinanceCan();
  const save = useBillNote();
  const [text, setText] = useState(b.note ?? '');
  const dirty = text.trim() !== (b.note ?? '');
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Shënimi i Erzës'
        description='Çfarë tha furnitori, çfarë propozon. Pronarët e shohin para vendimit.'
        order={3}
        size='sm'
        className='mb-3'
      />
      {can.writeBills ? (
        <>
          <Textarea
            aria-label='Shënimi i Erzës'
            autosize
            minRows={3}
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
          />
          <Box className='mt-2 flex items-center justify-between gap-3'>
            <Text className='text-caption text-secondary'>
              {b.noteAt
                ? `Ruajtur më ${formatFinanceDate(b.noteAt.slice(0, 10), false)}`
                : ''}
            </Text>
            <Button
              size='compact-sm'
              disabled={!dirty || !text.trim()}
              loading={save.isPending}
              onClick={() => save.mutate({ id: b.id, note: text.trim() })}
            >
              Ruaj shënimin
            </Button>
          </Box>
        </>
      ) : (
        <Text className='text-sub text-default'>{b.note ?? '—'}</Text>
      )}
    </Card>
  );
};

// ---------- Notat kreditore ----------

const CreditNotes = ({ bill: b }: { bill: BillDetail }) => {
  const can = useFinanceCan();
  const add = useBillCreditNote();
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState('');
  const [issuedOn, setIssuedOn] = useState<string | null>(todayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const cents = parseEuroToCents(amount);
  const submit = () =>
    add.mutate(
      {
        id: b.id,
        input: {
          number: number.trim(),
          issuedOn: issuedOn!,
          grossCents: cents!,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: () => {
          setOpen(false);
          setNumber('');
          setAmount('');
          setNote('');
        },
      },
    );
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Notat kreditore'
        order={3}
        size='sm'
        className='mb-3'
        action={
          can.writeBills && b.status !== 'e_anuluar' ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPlus size={14} />}
              onClick={() => setOpen(true)}
            >
              Shto notë kreditore
            </Button>
          ) : null
        }
      />
      {b.status === 'pritet_note' && (
        <Callout tone='warning' className='mb-3'>
          Pronarët kërkuan notë kreditore. Kur të vijë, shtoje këtu: fatura
          mbyllet.
        </Callout>
      )}
      {b.creditNotes.length === 0 ? (
        <EmptyState compact>Asnjë notë kreditore.</EmptyState>
      ) : (
        <Box className='divide-y divide-line'>
          {b.creditNotes.map((c) => (
            <Box key={c.id} className='flex items-center justify-between py-2'>
              <Box>
                <Text className='text-sub font-semibold text-default'>
                  {c.number}
                </Text>
                <Text className='text-caption text-secondary'>
                  {formatFinanceDate(c.issuedOn, false)}
                  {c.note ? ` · ${c.note}` : ''}
                </Text>
              </Box>
              <Money cents={-c.grossCents} strong />
            </Box>
          ))}
        </Box>
      )}
      <FormModal
        opened={open}
        onClose={() => setOpen(false)}
        title='Notë kreditore nga furnitori'
        size='md'
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        submitLabel='Ruaj'
        loading={add.isPending}
        disabled={!number.trim() || !issuedOn || !cents || cents <= 0}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Numri'
            withAsterisk
            value={number}
            onChange={(e) => setNumber(e.currentTarget.value)}
          />
          <DayInput
            label='Data'
            withAsterisk
            value={issuedOn}
            onChange={setIssuedOn}
          />
        </SimpleGrid>
        <TextInput
          label='Shuma me TVSH (€)'
          withAsterisk
          inputMode='decimal'
          placeholder={
            b.match.differenceCents
              ? (b.match.differenceCents / 100).toFixed(2)
              : ''
          }
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
        <Textarea
          label='Shënim'
          autosize
          minRows={1}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </FormModal>
    </Card>
  );
};

// ---------- Anulimi ----------

const CancelModal = ({
  billId,
  opened,
  onClose,
}: {
  billId: number;
  opened: boolean;
  onClose: () => void;
}) => {
  const cancel = useCancelBill();
  const [note, setNote] = useState('');
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Anulo faturën'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        cancel.mutate(
          { id: billId, note: note.trim() },
          { onSuccess: onClose },
        );
      }}
      submitLabel='Anulo faturën'
      submitColor='danger'
      cancelLabel='Mbyll'
      summary='Fatura nuk fshihet: mbetet e anuluar, me arsyen dhe emrin tënd.'
      loading={cancel.isPending}
      disabled={!note.trim()}
    >
      <Textarea
        label='Arsyeja'
        withAsterisk
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default BillDetailPage;
