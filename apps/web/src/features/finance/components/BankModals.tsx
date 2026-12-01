import {
  Box,
  Button,
  Checkbox,
  FileButton,
  SegmentedControl,
  Select,
  SimpleGrid,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconCheck,
  IconFileSpreadsheet,
  IconUpload,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import {
  Callout,
  DayInput,
  FormModal,
  Sheet,
  SheetFooter,
  StatusPill,
} from '@/components/common';
import type {
  BankAccount,
  BankImport,
  BankLine,
  LinkInput,
  LoanPlanReading,
} from '../api/bank';
import {
  BANK_LINK_STATE,
  formatCents,
  formatFinanceDate,
  lookOf,
  parseEuroToCents,
} from '../format';
import { useUploadFinanceDocument } from '../queries';
import {
  useAddPlanned,
  useCancelBankImport,
  useConfirmBankImport,
  useCreateLoan,
  useLinkBankLine,
  useLoans,
  useNewLoanPlan,
  useProposeBankImport,
  useReadLoanPlan,
  useSetOverdraft,
  useUpdateBankAccount,
} from '../queries/bank';
import { useClientsV2, useSupplierOptions } from '../queries/moneyOut';
import { linkText, todayIso } from './text';
import { Money } from './ui';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx';

/** "6.5" → 650 basis points (the same arithmetic as euros → cents). */
const parsePercentToBp = parseEuroToCents;
const centsToText = (c: number) => (c / 100).toFixed(2);

// ---------- Llogaria ----------

export const AccountModal = ({
  account,
  onClose,
}: {
  account: BankAccount | null;
  onClose: () => void;
}) => {
  const save = useUpdateBankAccount();
  const [opening, setOpening] = useState('');
  const [openingOn, setOpeningOn] = useState<string | null>(null);
  const [iban, setIban] = useState('');
  // A fresh form for every account opened.
  useEffect(() => {
    if (!account) return;
    setOpening(centsToText(account.openingCents));
    setOpeningOn(account.openingOn);
    setIban(account.iban ?? '');
  }, [account]);
  const cents = parseEuroToCents(opening);
  return (
    <FormModal
      opened={account != null}
      onClose={onClose}
      title={account ? `Llogaria · ${account.name}` : ''}
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        if (!account) return;
        save.mutate(
          {
            id: account.id,
            openingCents: cents!,
            openingOn,
            iban: iban.trim() || null,
          },
          { onSuccess: onClose },
        );
      }}
      submitLabel='Ruaj'
      summary='Gjendja e hapjes është gjendja në Pro-Data në datën e hapjes. Linjat e bankës para kësaj date nuk llogariten.'
      loading={save.isPending}
      disabled={cents == null}
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label='Gjendja e hapjes (€)'
          inputMode='decimal'
          value={opening}
          onChange={(e) => setOpening(e.currentTarget.value)}
          error={opening && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
        <DayInput
          label='Data e hapjes'
          value={openingOn}
          onChange={setOpeningOn}
        />
      </SimpleGrid>
      <TextInput
        label='IBAN'
        value={iban}
        onChange={(e) => setIban(e.currentTarget.value)}
      />
    </FormModal>
  );
};

// ---------- Importi i bankës (7.2) ----------

const VIA_TEXT: Record<string, string> = {
  loan: 'sipas planit të kredisë',
  subject: 'sipas subjektit',
  learned: 'si herën e kaluar',
  account: 'sipas kontos',
};

const REASON_TEXT: Record<string, string> = {
  unknown_subject: 'Subjekti nuk njihet',
  wrong_direction: 'Drejtimi nuk përputhet',
  no_subject: 'Pa subjekt',
};

const KIND_TEXT: Record<string, string> = {
  receipt: 'Arkëtim nga klienti',
  supplier_payment: 'Pagesë furnitorit',
  loan: 'Kësti i kredisë',
  plain: 'Me kontën e vet',
};

export const BankImportModal = ({
  opened,
  accounts,
  onClose,
}: {
  opened: boolean;
  accounts: BankAccount[];
  onClose: () => void;
}) => {
  const [accountId, setAccountId] = useState<string | null>(
    accounts[0] ? String(accounts[0].id) : null,
  );
  const [proposal, setProposal] = useState<BankImport | null>(null);
  const upload = useUploadFinanceDocument();
  const propose = useProposeBankImport();
  const confirm = useConfirmBankImport();
  const cancel = useCancelBankImport();

  const close = () => {
    setProposal(null);
    onClose();
  };

  const pick = async (file: File | null) => {
    if (!file || !accountId) return;
    const doc = await upload.mutateAsync({ file, type: 'BANK_STATEMENT' });
    const p = await propose.mutateAsync({
      documentId: doc.id,
      bankAccountId: Number(accountId),
    });
    setProposal(p);
  };

  return (
    <Sheet
      opened={opened}
      onClose={close}
      title='Banka nga Pro-Data'
      size={proposal ? 'xl' : 'md'}
    >
      {!proposal ? (
        <>
          <Box className='flex flex-col gap-5'>
            <Text className='text-sub text-secondary'>
              Në Pro-Data hap «Regjistrimi i ekstraktit», ruaje si Excel (.xlsx)
              dhe ngarkoje këtu. Asgjë nuk ruhet pa «Konfirmo».
            </Text>
            <Select
              label='Llogaria'
              withAsterisk
              data={accounts.map((a) => ({
                value: String(a.id),
                label: a.name,
              }))}
              value={accountId}
              onChange={setAccountId}
              allowDeselect={false}
            />
          </Box>
          <SheetFooter>
            <Button size='md' variant='default' onClick={close}>
              Anulo
            </Button>
            <FileButton onChange={(f) => void pick(f)} accept={XLSX}>
              {(props) => (
                <Button
                  {...props}
                  size='md'
                  disabled={!accountId}
                  loading={upload.isPending || propose.isPending}
                  leftSection={<IconUpload size={16} />}
                >
                  Zgjidh Excel-in
                </Button>
              )}
            </FileButton>
          </SheetFooter>
        </>
      ) : (
        <ProposalView
          proposal={proposal}
          busy={confirm.isPending || cancel.isPending}
          onConfirm={() => confirm.mutate(proposal.id, { onSuccess: close })}
          onCancel={() =>
            cancel.mutate(
              { id: proposal.id, note: 'Anuluar para konfirmimit' },
              { onSuccess: close },
            )
          }
        />
      )}
    </Sheet>
  );
};

const ProposalView = ({
  proposal: p,
  busy,
  onConfirm,
  onCancel,
}: {
  proposal: BankImport;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <>
    <Box className='flex flex-col gap-4'>
      <Box className='flex flex-wrap items-center gap-2'>
        <IconFileSpreadsheet size={18} aria-hidden />
        <Text className='text-sub font-semibold text-default'>
          {p.document?.fileName} · {p.account.name}
          {p.fromOn && p.toOn
            ? ` · ${formatFinanceDate(p.fromOn, false)} – ${formatFinanceDate(p.toOn, false)}`
            : ''}
        </Text>
      </Box>
      <SimpleGrid cols={{ base: 2, sm: 4 }}>
        <Fact label='Linja' value={p.total} />
        <Fact label='Të lidhura' value={p.linked} />
        <Fact label='Pa lidhje' value={p.unlinked} />
        <Fact label='Të importuara më parë' value={p.skipped} />
      </SimpleGrid>
      {p.problems.length > 0 && (
        <Callout tone='warning' title='Rreshta që nuk u lexuan'>
          {p.problems.slice(0, 6).join(' · ')}
        </Callout>
      )}
      <Box className='max-h-[50vh] overflow-auto'>
        <Table striped stickyHeader className='min-w-[720px] text-sub'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Data</Table.Th>
              <Table.Th>Subjekti</Table.Th>
              <Table.Th className='text-right'>Hyrje</Table.Th>
              <Table.Th className='text-right'>Dalje</Table.Th>
              <Table.Th>Lidhja</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {p.lines.map((l) => (
              <Table.Tr key={l.rowNo}>
                <Table.Td className='whitespace-nowrap'>
                  {formatFinanceDate(l.valueOn, false)}
                </Table.Td>
                <Table.Td>
                  <Text className='text-sub font-semibold'>
                    {l.subject ?? '—'}
                  </Text>
                  <Text className='text-caption text-secondary'>
                    {l.description ?? l.accountName ?? ''}
                  </Text>
                </Table.Td>
                <Table.Td className='text-right'>
                  {l.inCents ? <Money cents={l.inCents} /> : ''}
                </Table.Td>
                <Table.Td className='text-right'>
                  {l.outCents ? <Money cents={l.outCents} /> : ''}
                </Table.Td>
                <Table.Td>
                  {l.state === 'unlinked' ? (
                    <Box>
                      <StatusPill
                        look={lookOf(BANK_LINK_STATE, 'unlinked')}
                        size='sm'
                      />
                      <Text className='text-caption text-secondary'>
                        {REASON_TEXT[l.reason ?? ''] ?? ''}
                      </Text>
                    </Box>
                  ) : (
                    <Box>
                      <Text className='text-sub'>{linkText(l)}</Text>
                      <Text className='text-caption text-secondary'>
                        {KIND_TEXT[l.kind] ?? ''}
                        {l.via ? ` · ${VIA_TEXT[l.via]}` : ''}
                        {l.looseCents > 0
                          ? ` · ${formatCents(l.looseCents)} pa faturë`
                          : ''}
                      </Text>
                    </Box>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Box>
    </Box>
    <SheetFooter summary='Linjat pa lidhje ruhen gjithsesi; i lidh më pas me «Lidh».'>
      <Button size='md' variant='default' disabled={busy} onClick={onCancel}>
        Anulo importin
      </Button>
      <Button
        size='md'
        leftSection={<IconCheck size={18} aria-hidden />}
        loading={busy}
        onClick={onConfirm}
      >
        Konfirmo
      </Button>
    </SheetFooter>
  </>
);

const Fact = ({ label, value }: { label: string; value: number }) => (
  <Box className='rounded-card-sm bg-surface-muted p-3'>
    <Text className='text-caption text-secondary'>{label}</Text>
    <Text className='text-lead font-bold tabular-nums text-default'>
      {value}
    </Text>
  </Box>
);

// ---------- Lidh (a line the app could not place) ----------

export const LinkLineModal = ({
  line,
  onClose,
}: {
  line: BankLine | null;
  onClose: () => void;
}) => {
  const incoming = (line?.inCents ?? 0) > 0;
  const [kind, setKind] = useState<LinkInput['kind']>('SUPPLIER_PAYMENT');
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [loanId, setLoanId] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  // A fresh form for every line opened.
  useEffect(() => {
    if (!line) return;
    setKind(line.inCents > 0 ? 'RECEIPT' : 'SUPPLIER_PAYMENT');
    setPartnerId(null);
    setSupplierId(null);
    setNewName(line.subject ?? '');
    setLoanId(null);
    setRemember(true);
  }, [line]);
  const clients = useClientsV2(line != null && kind === 'RECEIPT');
  const suppliers = useSupplierOptions(
    line != null && kind === 'SUPPLIER_PAYMENT',
  );
  const link = useLinkBankLine();

  const kinds = incoming
    ? [
        { value: 'RECEIPT', label: 'Klient' },
        { value: 'PLAIN', label: 'Tjetër' },
      ]
    : [
        { value: 'SUPPLIER_PAYMENT', label: 'Furnitor' },
        { value: 'LOAN', label: 'Kredia' },
        { value: 'PLAIN', label: 'Tjetër' },
      ];

  const ready =
    kind === 'PLAIN' ||
    (kind === 'RECEIPT' && partnerId) ||
    (kind === 'LOAN' && loanId) ||
    (kind === 'SUPPLIER_PAYMENT' &&
      supplierId &&
      (supplierId !== 'new' || newName.trim()));

  return (
    <FormModal
      opened={line != null}
      onClose={onClose}
      title='Lidh linjën'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        if (!line) return;
        link.mutate(
          {
            id: line.id,
            input: {
              kind,
              remember,
              partnerId: kind === 'RECEIPT' ? Number(partnerId) : null,
              supplierId:
                kind === 'SUPPLIER_PAYMENT' && supplierId !== 'new'
                  ? Number(supplierId)
                  : null,
              newSupplierName:
                kind === 'SUPPLIER_PAYMENT' && supplierId === 'new'
                  ? newName.trim()
                  : null,
              loanId: kind === 'LOAN' ? Number(loanId) : null,
            },
          },
          { onSuccess: onClose },
        );
      }}
      submitLabel='Lidh'
      summary={
        kind === 'PLAIN'
          ? 'Mbetet me kontën e vet (ATK, doganë, rroga, tarifa, shpenzime).'
          : undefined
      }
      loading={link.isPending}
      disabled={!ready}
    >
      {line && (
        <Box className='rounded-card-sm bg-surface-muted p-3'>
          <Text className='text-sub font-bold text-default'>
            {line.subject ?? 'Pa subjekt'} ·{' '}
            <Money cents={incoming ? line.inCents : -line.outCents} />
          </Text>
          <Text className='text-caption text-secondary'>
            {formatFinanceDate(line.valueOn, false)} · {line.account.name}
            {line.accountCode ? ` · konto ${line.accountCode}` : ''}
            {line.description ? ` · ${line.description}` : ''}
          </Text>
        </Box>
      )}
      <SegmentedControl
        fullWidth
        data={kinds}
        value={kind}
        onChange={(v) => setKind(v as LinkInput['kind'])}
      />
      {kind === 'RECEIPT' && (
        <Select
          label='Klienti'
          searchable
          data={(clients.data ?? []).map((c) => ({
            value: String(c.id),
            label: c.name,
          }))}
          value={partnerId}
          onChange={setPartnerId}
        />
      )}
      {kind === 'SUPPLIER_PAYMENT' && (
        <>
          <Select
            label='Furnitori'
            searchable
            data={[
              { value: 'new', label: '+ Furnitor i ri' },
              ...(suppliers.data ?? []).map((s) => ({
                value: String(s.id),
                label: s.name,
              })),
            ]}
            value={supplierId}
            onChange={setSupplierId}
          />
          {supplierId === 'new' && (
            <TextInput
              label='Emri i furnitorit të ri'
              value={newName}
              onChange={(e) => setNewName(e.currentTarget.value)}
            />
          )}
        </>
      )}
      {kind === 'LOAN' && <LoanSelect value={loanId} onChange={setLoanId} />}
      <Checkbox
        checked={remember}
        onChange={(e) => setRemember(e.currentTarget.checked)}
        label='Mbaje mend për importet e ardhshme (konto + subjekti)'
      />
    </FormModal>
  );
};

/** The loans list, fetched only while the link form shows it. */
const LoanSelect = ({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
}) => {
  const loans = useLoans();
  return (
    <Select
      label='Kredia'
      data={(loans.data ?? []).map((l) => ({
        value: String(l.id),
        label: l.bank,
      }))}
      value={value}
      onChange={onChange}
    />
  );
};

// ---------- Pagesë e planifikuar ----------

export const PlannedModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useAddPlanned();
  const suppliers = useSupplierOptions(opened);
  const [on, setOn] = useState<string | null>(todayIso());
  const [monthOnly, setMonthOnly] = useState(false);
  const [amount, setAmount] = useState('');
  const [whatFor, setWhatFor] = useState('');
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const cents = parseEuroToCents(amount);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto pagesë'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate(
          {
            plannedOn: on!,
            monthOnly,
            amountCents: cents!,
            whatFor: whatFor.trim(),
            supplierId: supplierId ? Number(supplierId) : null,
          },
          {
            onSuccess: () => {
              setAmount('');
              setWhatFor('');
              setSupplierId(null);
              onClose();
            },
          },
        );
      }}
      submitLabel='Shto'
      summary='Vetëm për planifikim: del te parashikimi i parave. Pagesat ndaj furnitorëve nuk kanë afate.'
      loading={add.isPending}
      disabled={!on || !cents || cents <= 0 || !whatFor.trim()}
    >
      <TextInput
        label='Për çfarë'
        withAsterisk
        placeholder='p.sh. Panelet për Depo Alba'
        value={whatFor}
        onChange={(e) => setWhatFor(e.currentTarget.value)}
      />
      <Select
        label='Furnitori (nëse ka)'
        placeholder='Zgjidh furnitorin'
        searchable
        clearable
        data={(suppliers.data ?? []).map((s) => ({
          value: String(s.id),
          label: s.name,
        }))}
        value={supplierId}
        onChange={setSupplierId}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DayInput label='Data' withAsterisk value={on} onChange={setOn} />
        <TextInput
          label='Shuma (€)'
          withAsterisk
          inputMode='decimal'
          placeholder='p.sh. 12000.00'
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
      </SimpleGrid>
      <Checkbox
        checked={monthOnly}
        onChange={(e) => setMonthOnly(e.currentTarget.checked)}
        label='Dihet vetëm muaji, jo dita'
      />
    </FormModal>
  );
};

// ---------- Overdrafti ----------

export const OverdraftModal = ({
  opened,
  accounts,
  onClose,
}: {
  opened: boolean;
  accounts: BankAccount[];
  onClose: () => void;
}) => {
  const set = useSetOverdraft();
  const current = accounts.find((a) => a.overdraft);
  const [accountId, setAccountId] = useState<string | null>(
    current ? String(current.id) : accounts[0] ? String(accounts[0].id) : null,
  );
  const [limit, setLimit] = useState(
    current?.overdraft ? centsToText(current.overdraft.limitCents) : '',
  );
  const [rate, setRate] = useState(
    current?.overdraft ? String(current.overdraft.rateBp / 100) : '',
  );
  const [endsOn, setEndsOn] = useState<string | null>(
    current?.overdraft?.endsOn ?? null,
  );
  const cents = parseEuroToCents(limit);
  const bp = parsePercentToBp(rate);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Overdrafti'
      onSubmit={(e) => {
        e.preventDefault();
        set.mutate(
          {
            bankAccountId: Number(accountId),
            limitCents: cents!,
            rateBp: bp!,
            endsOn,
          },
          { onSuccess: onClose },
        );
      }}
      submitLabel='Ruaj'
      loading={set.isPending}
      disabled={!accountId || cents == null || bp == null}
    >
      <Select
        label='Llogaria'
        data={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
        value={accountId}
        onChange={setAccountId}
        allowDeselect={false}
      />
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <TextInput
          label='Limiti (€)'
          withAsterisk
          inputMode='decimal'
          value={limit}
          onChange={(e) => setLimit(e.currentTarget.value)}
        />
        <TextInput
          label='Interesi (%)'
          withAsterisk
          inputMode='decimal'
          value={rate}
          onChange={(e) => setRate(e.currentTarget.value)}
        />
        <DayInput label='Skadon më' value={endsOn} onChange={setEndsOn} />
      </SimpleGrid>
    </FormModal>
  );
};

// ---------- Kredia: plan upload → check → confirm (7.3) ----------

/** New loan (loanId null) or a new plan for an existing loan. */
export const LoanPlanModal = ({
  opened,
  loanId,
  onClose,
  onSaved,
}: {
  opened: boolean;
  loanId: number | null;
  onClose: () => void;
  onSaved?: (id: number) => void;
}) => {
  const upload = useUploadFinanceDocument();
  const read = useReadLoanPlan();
  const create = useCreateLoan();
  const replace = useNewLoanPlan();
  const [docId, setDocId] = useState<number | null>(null);
  const [plan, setPlan] = useState<LoanPlanReading | null>(null);
  const [bank, setBank] = useState('');
  const [subject, setSubject] = useState('');
  const [rate, setRate] = useState('');
  const bp = parsePercentToBp(rate);

  const close = () => {
    setPlan(null);
    setDocId(null);
    onClose();
  };

  const pick = async (file: File | null) => {
    if (!file) return;
    const doc = await upload.mutateAsync({ file, type: 'LOAN_PLAN' });
    setDocId(doc.id);
    setPlan(await read.mutateAsync(doc.id));
  };

  const done = (r: { id: number }) => {
    onSaved?.(r.id);
    close();
  };

  return (
    <Sheet
      opened={opened}
      onClose={close}
      title={loanId ? 'Ngarko plan të ri' : 'Kredi e re'}
      size={plan ? 'xl' : 'md'}
    >
      {!plan ? (
        <>
          <Text className='text-sub text-secondary'>
            Ngarko planin e amortizimit nga banka: Excel (.xlsx) ose PDF. Shumat
            kontrollohen para se të ruhen.
          </Text>
          <SheetFooter>
            <Button size='md' variant='default' onClick={close}>
              Anulo
            </Button>
            <FileButton
              onChange={(f) => void pick(f)}
              accept={`${XLSX},application/pdf,.pdf`}
            >
              {(props) => (
                <Button
                  {...props}
                  size='md'
                  loading={upload.isPending || read.isPending}
                  leftSection={<IconUpload size={16} />}
                >
                  Zgjidh planin
                </Button>
              )}
            </FileButton>
          </SheetFooter>
        </>
      ) : (
        <>
          <Box className='flex flex-col gap-4'>
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <Box>
                <Text className='text-caption text-secondary'>
                  Shuma e kredisë
                </Text>
                <Money cents={plan.principalCents} strong />
              </Box>
              <Box>
                <Text className='text-caption text-secondary'>Muaj</Text>
                <Text className='font-bold'>{plan.months}</Text>
              </Box>
              <Box>
                <Text className='text-caption text-secondary'>
                  Kësti i parë
                </Text>
                <Text className='font-bold'>
                  {formatFinanceDate(plan.firstPaymentOn, false)}
                </Text>
              </Box>
              <Box>
                <Text className='text-caption text-secondary'>Kësti mujor</Text>
                <Money cents={plan.rows[0]?.paymentCents ?? 0} strong />
              </Box>
            </SimpleGrid>
            {plan.problems.length > 0 ? (
              <Callout tone='danger' title='Plani nuk përputhet'>
                {plan.problems.slice(0, 6).join(' · ')}
              </Callout>
            ) : (
              <Callout tone='success' title='Plani përputhet'>
                Kryegjëja dhe interesi mblidhen saktë në çdo rresht.
              </Callout>
            )}
            {plan.badRows.length > 0 && (
              <Text className='text-caption text-secondary'>
                Rreshta të palexuar në Excel: {plan.badRows.join(', ')}
              </Text>
            )}
            {!loanId && (
              <SimpleGrid cols={{ base: 1, sm: 3 }}>
                <TextInput
                  label='Banka'
                  withAsterisk
                  value={bank}
                  onChange={(e) => setBank(e.currentTarget.value)}
                />
                <TextInput
                  label='Interesi vjetor (%)'
                  withAsterisk
                  inputMode='decimal'
                  value={rate}
                  onChange={(e) => setRate(e.currentTarget.value)}
                />
                <TextInput
                  label='Si shkruhet në ekstrakt'
                  description='Subjekti ose emri i kontos'
                  inputWrapperOrder={['label', 'input', 'description']}
                  value={subject}
                  onChange={(e) => setSubject(e.currentTarget.value)}
                />
              </SimpleGrid>
            )}
            <PlanTable rows={plan.rows} />
          </Box>
          <SheetFooter>
            <Button size='md' variant='default' onClick={close}>
              Anulo
            </Button>
            <Button
              size='md'
              leftSection={<IconCheck size={18} aria-hidden />}
              disabled={
                plan.problems.length > 0 ||
                (!loanId && (!bank.trim() || bp == null))
              }
              loading={create.isPending || replace.isPending}
              onClick={() =>
                loanId
                  ? replace.mutate(
                      { id: loanId, documentId: docId, rows: plan.rows },
                      { onSuccess: done },
                    )
                  : create.mutate(
                      {
                        bank: bank.trim(),
                        bankSubject: subject.trim() || null,
                        principalCents: plan.principalCents,
                        rateBp: bp!,
                        months: plan.months,
                        documentId: docId,
                        rows: plan.rows,
                      },
                      { onSuccess: done },
                    )
              }
            >
              Konfirmo
            </Button>
          </SheetFooter>
        </>
      )}
    </Sheet>
  );
};

const PlanTable = ({ rows }: { rows: LoanPlanReading['rows'] }) => (
  <Box className='max-h-[40vh] overflow-auto'>
    <Table striped stickyHeader className='text-sub'>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Nr.</Table.Th>
          <Table.Th>Data</Table.Th>
          <Table.Th className='text-right'>Kësti</Table.Th>
          <Table.Th className='text-right'>Interesi</Table.Th>
          <Table.Th className='text-right'>Kryegjëja</Table.Th>
          <Table.Th className='text-right'>Mbetja</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((r) => (
          <Table.Tr key={r.no}>
            <Table.Td>{r.no}</Table.Td>
            <Table.Td>{formatFinanceDate(r.dueOn, false)}</Table.Td>
            <Table.Td className='text-right'>
              <Money cents={r.paymentCents} />
            </Table.Td>
            <Table.Td className='text-right'>
              <Money cents={r.interestCents} />
            </Table.Td>
            <Table.Td className='text-right'>
              <Money cents={r.principalCents} />
            </Table.Td>
            <Table.Td className='text-right'>
              <Money cents={r.balanceCents} />
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  </Box>
);
