import {
  Anchor,
  Box,
  Button,
  Select,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconBuildingBank,
  IconCash,
  IconCoins,
  IconDownload,
  IconPencil,
  IconPlus,
  IconReceipt2,
  IconReceiptRefund,
  IconShieldCheck,
} from '@tabler/icons-react';
import { useState } from 'react';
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
  StatCard,
} from '@/components/common';
import type { LedgerRow, SupplierCard, SupplierType } from '../api/moneyOut';
import KartelaCompareButton from '../components/KartelaCompare';
import { billPath, todayIso } from '../components/text';
import {
  BillPill,
  CoveredPill,
  Money,
  SupplierStatePill,
} from '../components/ui';
import { TABLE_TD, TABLE_TH } from '../components/tableStyles';
import {
  formatCents,
  formatFinanceDate,
  parseEuroToCents,
  SUPPLIER_TYPE,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useFinanceStatus } from '../queries';
import {
  useAddBankAccount,
  useAddSupplierPayment,
  useCancelSupplierPayment,
  useSupplierCard,
  useSupplierCreditNote,
  useUpdateSupplier,
  useVerifyBankAccount,
} from '../queries/moneyOut';

const SUPPLIERS_TAB = '/finance?tab=furnitoret';

/** Kartela e furnitorit (8.8, page 16). */
const SupplierCardPage = () => {
  const { id } = useParams();
  const supplierId = Number(id);
  const { data: status, isLoading: statusLoading } = useFinanceStatus();
  const { data, isLoading, error } = useSupplierCard(
    Number.isInteger(supplierId) ? supplierId : null,
  );
  if (!statusLoading && !status?.enabled) {
    return <Navigate to='/finance' replace />;
  }
  return (
    <LoadState
      loading={isLoading || statusLoading}
      error={error ? 'Furnitori nuk u gjet ose nuk u ngarkua.' : null}
      empty={null}
      rows={5}
    >
      {data && <Detail card={data} />}
    </LoadState>
  );
};

const Detail = ({ card: s }: { card: SupplierCard }) => {
  const can = useFinanceCan();
  const [paying, setPaying] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const m = s.money;
  return (
    <Box className='flex flex-col gap-5'>
      <Box>
        <Button
          component={Link}
          to={SUPPLIERS_TAB}
          variant='default'
          size='compact-sm'
          leftSection={<IconArrowLeft size={16} />}
          className='mb-3'
        >
          Furnitorët
        </Button>
        <DpPageHeader
          title={s.name}
          description={
            [
              s.supplierType ? SUPPLIER_TYPE[s.supplierType] : null,
              s.nui ? `NUI ${s.nui}` : null,
              s.country,
            ]
              .filter(Boolean)
              .join(' · ') || undefined
          }
          aside={<SupplierStatePill state={m.state} />}
          action={
            <>
              {can.payOut && (
                <Button
                  leftSection={<IconCash size={16} />}
                  onClick={() => setPaying(true)}
                >
                  Pagesë me dorë
                </Button>
              )}
              {can.writeBills && (
                <Button
                  variant='default'
                  leftSection={<IconReceiptRefund size={16} />}
                  onClick={() => setCrediting(true)}
                >
                  Notë kreditore
                </Button>
              )}
              {can.importBank && <KartelaCompareButton supplierId={s.id} />}
            </>
          }
        />
      </Box>

      {s.status === 'BLOCKED' && (
        <Callout tone='danger' title='Furnitor i bllokuar'>
          Nuk i paguhet derisa të zhbllokohet te të dhënat fiskale.
        </Callout>
      )}

      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone={m.balanceCents < 0 ? 'info' : 'warning'}
          icon={IconCoins}
          label={m.balanceCents < 0 ? 'Avans i dhënë' : 'Borxhi'}
          value={formatCents(Math.abs(m.balanceCents))}
          note={
            m.contestedCount
              ? `nga këto ${formatCents(m.contestedCents)} të kontestuara`
              : 'Asgjë e kontestuar'
          }
        />
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconReceipt2}
          label='Fatura'
          value={formatCents(m.billsCents)}
          note={`${m.billsCount} fatura${s.cancelledBills ? ` · ${s.cancelledBills} të anuluara` : ''}`}
        />
        <StatCard
          layout='tile'
          tone='neutral'
          icon={IconReceiptRefund}
          label='Nota kreditore'
          value={formatCents(m.creditNotesCents)}
          note={`${m.creditNotesCount}`}
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCash}
          label='Pagesa'
          value={formatCents(m.paymentsCents)}
          note={
            m.lastPaymentOn
              ? `e fundit më ${formatFinanceDate(m.lastPaymentOn, false)}`
              : 'Asnjë pagesë'
          }
        />
      </Box>

      {/* Side by side only where the kartela fits whole; below that the
          ledger takes the full width and the two cards sit under it,
          Të dhënat first. */}
      <Box className='grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_380px]'>
        <Ledger card={s} />
        <Box className='grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-1'>
          <Fiscal card={s} />
          <BankAccounts card={s} />
        </Box>
      </Box>

      <PaymentModal
        supplierId={s.id}
        opened={paying}
        onClose={() => setPaying(false)}
      />
      <CreditNoteModal
        card={s}
        opened={crediting}
        onClose={() => setCrediting(false)}
      />
    </Box>
  );
};

// ---------- Kartela ----------

const KIND_TEXT: Record<LedgerRow['kind'], string> = {
  bill: 'Faturë',
  credit_note: 'Notë kreditore',
  payment: 'Pagesë',
};

const SOURCE_TEXT = { banka: 'nga banka', me_dore: 'me dorë' } as const;

/**
 * "Përshkrimi" of a row: the bill's description and project, or the
 * payment's note. A note that names the bank on a payment entered by hand
 * is left out, so a "me dorë" payment never reads as a bank one.
 */
const describe = (r: LedgerRow): string => {
  if (r.kind === 'bill') {
    return [r.description, r.project].filter(Boolean).join(' · ');
  }
  if (r.kind === 'payment') {
    if (r.source === 'me_dore' && /bank/i.test(r.ref)) return '';
    return r.ref;
  }
  return r.billId ? 'për një faturë' : '';
};

/** The row's document: the bill's number, the note's number, or the source. */
const docOf = (r: LedgerRow) =>
  r.kind === 'payment'
    ? `Pagesë ${SOURCE_TEXT[r.source]}`
    : `${KIND_TEXT[r.kind]} ${r.ref}`.trim();

const centsCsv = (c: number) => (c / 100).toFixed(2);

/** "Shkarko": the kartela as CSV (Excel opens it; ; as separator). */
const downloadLedger = (s: SupplierCard) => {
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ['Data', 'Dokumenti', 'Përshkrimi', 'Detyrim', 'Pagesë', 'Saldo'],
    ...s.ledger.map((r) => [
      r.date,
      docOf(r),
      describe(r),
      r.kind === 'bill' ? centsCsv(r.amountCents) : '',
      r.kind === 'bill' ? '' : centsCsv(r.amountCents),
      centsCsv(r.balanceAfterCents),
    ]),
    [
      todayIso(),
      '',
      'Detyrimi i hapur sot',
      '',
      '',
      centsCsv(s.money.balanceCents),
    ],
  ];
  const text = '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/csv;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `kartela-${s.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-${todayIso()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

const Ledger = ({ card: s }: { card: SupplierCard }) => {
  const can = useFinanceCan();
  const cancel = useCancelSupplierPayment();
  const [cancelling, setCancelling] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const th = TABLE_TH;
  const td = TABLE_TD;
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Kartela e furnitorit'
        description='Çdo faturë, notë kreditore dhe pagesë, me saldon pas secilës.'
        order={3}
        size='sm'
        className='mb-3'
        action={
          s.ledger.length > 0 ? (
            <Button
              variant='default'
              size='compact-sm'
              leftSection={<IconDownload size={16} />}
              onClick={() => downloadLedger(s)}
            >
              Shkarko
            </Button>
          ) : undefined
        }
      />
      {s.ledger.length === 0 ? (
        <EmptyState compact>Asnjë lëvizje ende.</EmptyState>
      ) : (
        <Box className='overflow-x-auto'>
          <table className='w-full min-w-[860px] border-collapse'>
            <thead>
              <tr className='border-b border-line'>
                <th className={th}>Data</th>
                <th className={th}>Dokumenti</th>
                <th className={th}>Përshkrimi</th>
                <th className={`${th} text-right`}>Detyrim</th>
                <th className={`${th} text-right`}>Pagesë</th>
                <th className={`${th} text-right`}>Saldo</th>
                <th className={th}>Mbuluar</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className='divide-y divide-line'>
              {s.ledger.map((r, i) => (
                <tr key={`${r.kind}-${i}`}>
                  <td className={`${td} whitespace-nowrap`}>
                    {formatFinanceDate(r.date, false)}
                  </td>
                  <td className={td}>
                    {r.kind === 'bill' ? (
                      <>
                        <Text className='text-caption text-secondary'>
                          Faturë
                        </Text>
                        <Anchor
                          component={Link}
                          to={billPath(r.billId)}
                          className='text-sub font-semibold'
                        >
                          {r.ref}
                        </Anchor>
                      </>
                    ) : r.kind === 'credit_note' ? (
                      <>
                        <Text className='text-caption text-secondary'>
                          Notë kreditore
                        </Text>
                        <Text className='text-sub font-semibold text-default'>
                          {r.ref || '—'}
                        </Text>
                      </>
                    ) : (
                      <Text className='text-sub font-semibold text-default'>
                        {docOf(r)}
                      </Text>
                    )}
                  </td>
                  <td className={`${td} max-w-[240px]`}>
                    <Text className='text-sub text-default'>
                      {describe(r) || '—'}
                    </Text>
                  </td>
                  <td className={`${td} text-right`}>
                    {r.kind === 'bill' ? <Money cents={r.amountCents} /> : null}
                  </td>
                  <td className={`${td} text-right`}>
                    {r.kind === 'bill' ? null : <Money cents={r.amountCents} />}
                  </td>
                  <td className={`${td} text-right`}>
                    <Money cents={r.balanceAfterCents} strong />
                  </td>
                  <td className={td}>
                    {r.kind === 'bill' ? (
                      <Box className='flex flex-col items-start gap-0.5'>
                        <CoveredPill kind={r.covered.kind} />
                        {r.covered.kind === 'part' && (
                          <Text className='text-caption tabular-nums text-secondary'>
                            {formatCents(r.covered.cents)} nga{' '}
                            {formatCents(r.amountCents)}
                          </Text>
                        )}
                        {r.status &&
                          r.status !== 'ne_rregull' &&
                          r.covered.kind !== 'contested' && (
                            <BillPill status={r.status} />
                          )}
                      </Box>
                    ) : null}
                  </td>
                  <td className={`${td} text-right`}>
                    {r.kind === 'payment' &&
                      r.source === 'me_dore' &&
                      r.id != null &&
                      can.payOut && (
                        <Button
                          size='compact-xs'
                          variant='subtle'
                          color='neutral'
                          onClick={() => {
                            setNote('');
                            setCancelling(r.id!);
                          }}
                        >
                          Anulo
                        </Button>
                      )}
                  </td>
                </tr>
              ))}
              <tr className='bg-surface-sunken'>
                <td className={td} />
                <td className={td} />
                <td className={`${td} font-bold text-default`} colSpan={3}>
                  {s.money.balanceCents < 0
                    ? 'Avansi i dhënë sot'
                    : 'Detyrimi i hapur sot'}
                </td>
                <td className={`${td} text-right`}>
                  <Money cents={Math.abs(s.money.balanceCents)} strong />
                </td>
                <td className={td} colSpan={2} />
              </tr>
            </tbody>
          </table>
        </Box>
      )}
      <Text className='mt-3 text-caption text-secondary'>
        «Mbuluar» është vetëm llogaritje: pagesat mbulojnë faturat më të vjetra
        së pari. Nuk ruhet dhe nuk lidh pagesën me faturën. Faturat e
        kontestuara nuk mbulohen.
      </Text>
      <FormModal
        opened={cancelling != null}
        onClose={() => setCancelling(null)}
        title='Anulo pagesën'
        size='md'
        onSubmit={(e) => {
          e.preventDefault();
          cancel.mutate(
            { paymentId: cancelling!, note: note.trim() },
            { onSuccess: () => setCancelling(null) },
          );
        }}
        submitLabel='Anulo pagesën'
        submitColor='danger'
        cancelLabel='Mbyll'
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
    </Card>
  );
};

// ---------- Llogaritë bankare ----------

const BankAccounts = ({ card: s }: { card: SupplierCard }) => {
  const can = useFinanceCan();
  const add = useAddBankAccount();
  const verify = useVerifyBankAccount();
  const [adding, setAdding] = useState(false);
  const [iban, setIban] = useState('');
  const [bank, setBank] = useState('');
  const [verifying, setVerifying] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const accounts = s.bankAccounts.filter((a) => a.active);
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Llogaritë bankare'
        description='Një llogari e re verifikohet me telefon, në një numër të njohur, jo në atë të emailit.'
        order={3}
        size='sm'
        className='mb-3'
        action={
          can.writeBills ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPlus size={14} />}
              onClick={() => setAdding(true)}
            >
              Shto llogari
            </Button>
          ) : null
        }
      />
      {accounts.length === 0 ? (
        <EmptyState compact icon={IconBuildingBank}>
          Asnjë llogari e regjistruar.
        </EmptyState>
      ) : (
        <Box className='divide-y divide-line'>
          {accounts.map((a) => (
            <Box
              key={a.id}
              className='flex flex-wrap items-center justify-between gap-2 py-2'
            >
              <Box className='min-w-0'>
                <Text className='font-mono text-sub font-semibold text-default'>
                  {a.iban}
                </Text>
                <Text className='text-caption text-secondary'>
                  {a.bank ?? ''}
                  {a.verifiedAt
                    ? `${a.bank ? ' · ' : ''}verifikuar më ${formatFinanceDate(a.verifiedAt.slice(0, 10), false)}${a.verifiedBy?.name ? ` nga ${a.verifiedBy.name}` : ''}${a.verifyNote ? ` · ${a.verifyNote}` : ''}`
                    : `${a.bank ? ' · ' : ''}pa verifikuar`}
                </Text>
              </Box>
              {a.verifiedAt ? (
                <IconShieldCheck
                  size={18}
                  className='text-success-fg'
                  aria-label='E verifikuar'
                />
              ) : can.writeBills ? (
                <Button
                  size='compact-xs'
                  variant='light'
                  onClick={() => {
                    setNote('');
                    setVerifying(a.id);
                  }}
                >
                  Shëno të verifikuar
                </Button>
              ) : null}
            </Box>
          ))}
        </Box>
      )}

      <FormModal
        opened={adding}
        onClose={() => setAdding(false)}
        title='Llogari e re'
        size='md'
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(
            {
              id: s.id,
              iban: iban.replace(/\s/g, '').toUpperCase(),
              bank: bank.trim() || null,
            },
            {
              onSuccess: () => {
                setAdding(false);
                setIban('');
                setBank('');
              },
            },
          );
        }}
        submitLabel='Shto'
        summary='Ruhet si «pa verifikuar» derisa ta konfirmosh me telefon.'
        loading={add.isPending}
        disabled={iban.replace(/\s/g, '').length < 15}
      >
        <TextInput
          label='IBAN'
          withAsterisk
          value={iban}
          onChange={(e) => setIban(e.currentTarget.value)}
        />
        <TextInput
          label='Banka'
          value={bank}
          onChange={(e) => setBank(e.currentTarget.value)}
        />
      </FormModal>

      <FormModal
        opened={verifying != null}
        onClose={() => setVerifying(null)}
        title='Shëno të verifikuar'
        size='md'
        onSubmit={(e) => {
          e.preventDefault();
          verify.mutate(
            { accountId: verifying!, note: note.trim() },
            { onSuccess: () => setVerifying(null) },
          );
        }}
        submitLabel='Verifikuar'
        loading={verify.isPending}
        disabled={!note.trim()}
      >
        <Textarea
          label='Kë telefonove dhe në cilin numër?'
          withAsterisk
          placeholder='p.sh. Arben, kontabiliteti, +383 44 …'
          autosize
          minRows={2}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </FormModal>
    </Card>
  );
};

// ---------- Të dhënat fiskale ----------

const Fiscal = ({ card: s }: { card: SupplierCard }) => {
  const can = useFinanceCan();
  const [editing, setEditing] = useState(false);
  const row = (label: string, value: string | null) => (
    <Box className='flex items-start justify-between gap-3 py-2'>
      <Text className='text-sub text-secondary'>{label}</Text>
      <Text className='text-right text-sub font-semibold text-default'>
        {value || '—'}
      </Text>
    </Box>
  );
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Të dhënat fiskale'
        order={3}
        size='sm'
        className='mb-2'
        action={
          can.writeBills ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPencil size={14} />}
              onClick={() => setEditing(true)}
            >
              Ndrysho
            </Button>
          ) : null
        }
      />
      <Box className='divide-y divide-line'>
        {row('Lloji', s.supplierType ? SUPPLIER_TYPE[s.supplierType]! : null)}
        {row('NUI', s.nui)}
        {row('Nr. TVSH', s.vatNo)}
        {row('Adresa', s.address)}
        {row('Shteti', s.country)}
        {row('Emri në Pro-Data', s.prodataName)}
        {row(
          'Kontakti',
          [s.contactName, s.phone, s.email].filter(Boolean).join(' · '),
        )}
        {row('Statusi', s.status === 'BLOCKED' ? 'I bllokuar' : 'Aktiv')}
      </Box>
      {editing && <FiscalModal card={s} onClose={() => setEditing(false)} />}
    </Card>
  );
};

const FiscalModal = ({
  card: s,
  onClose,
}: {
  card: SupplierCard;
  onClose: () => void;
}) => {
  const update = useUpdateSupplier();
  const [name, setName] = useState(s.name);
  const [type, setType] = useState<string | null>(s.supplierType);
  const [status, setStatus] = useState<string>(s.status);
  const [nui, setNui] = useState(s.nui ?? '');
  const [vatNo, setVatNo] = useState(s.vatNo ?? '');
  const [address, setAddress] = useState(s.address ?? '');
  const [country, setCountry] = useState(s.country ?? '');
  const [prodataName, setProdataName] = useState(s.prodataName ?? '');
  return (
    <FormModal
      opened
      onClose={onClose}
      title='Të dhënat fiskale'
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate(
          {
            id: s.id,
            input: {
              name: name.trim(),
              supplierType: type as SupplierType | null,
              status: status as 'ACTIVE' | 'BLOCKED',
              nui: nui.trim() || null,
              vatNo: vatNo.trim() || null,
              address: address.trim() || null,
              country: country.trim() || s.country,
              prodataName: prodataName.trim() || null,
            },
          },
          { onSuccess: onClose },
        );
      }}
      submitLabel='Ruaj'
      loading={update.isPending}
      disabled={!name.trim()}
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label='Emri'
          withAsterisk
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Select
          label='Lloji'
          clearable
          data={Object.entries(SUPPLIER_TYPE).map(([value, label]) => ({
            value,
            label,
          }))}
          value={type}
          onChange={setType}
        />
        <TextInput
          label='NUI'
          value={nui}
          onChange={(e) => setNui(e.currentTarget.value)}
        />
        <TextInput
          label='Nr. TVSH'
          value={vatNo}
          onChange={(e) => setVatNo(e.currentTarget.value)}
        />
        <TextInput
          label='Adresa'
          value={address}
          onChange={(e) => setAddress(e.currentTarget.value)}
        />
        <TextInput
          label='Shteti'
          value={country}
          onChange={(e) => setCountry(e.currentTarget.value)}
        />
        <TextInput
          label='Emri në Pro-Data'
          description='Si shkruhet te kartela e Pro-Data-s.'
          inputWrapperOrder={['label', 'input', 'description']}
          value={prodataName}
          onChange={(e) => setProdataName(e.currentTarget.value)}
        />
        <Select
          label='Statusi'
          allowDeselect={false}
          data={[
            { value: 'ACTIVE', label: 'Aktiv' },
            { value: 'BLOCKED', label: 'I bllokuar' },
          ]}
          value={status}
          onChange={(v) => v && setStatus(v)}
        />
      </SimpleGrid>
    </FormModal>
  );
};

// ---------- Pagesë me dorë, notë kreditore ----------

const PaymentModal = ({
  supplierId,
  opened,
  onClose,
}: {
  supplierId: number;
  opened: boolean;
  onClose: () => void;
}) => {
  const pay = useAddSupplierPayment();
  const [paidOn, setPaidOn] = useState<string | null>(todayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const cents = parseEuroToCents(amount);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Pagesë me dorë'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        pay.mutate(
          {
            id: supplierId,
            paidOn: paidOn!,
            amountCents: cents!,
            note: note.trim() || null,
          },
          {
            onSuccess: () => {
              setAmount('');
              setNote('');
              onClose();
            },
          },
        );
      }}
      submitLabel='Shëno pagesën'
      loading={pay.isPending}
      disabled={!paidOn || !cents || cents <= 0}
    >
      <Text className='text-sub text-secondary'>
        Për pagesat që nuk vijnë nga ekstrakti i bankës (p.sh. para në dorë).
        Pagesat nga banka shtohen vetë me importin.
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DayInput
          label='Data'
          withAsterisk
          value={paidOn}
          onChange={setPaidOn}
        />
        <TextInput
          label='Shuma (€)'
          withAsterisk
          inputMode='decimal'
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
      </SimpleGrid>
      <Textarea
        label='Shënim'
        autosize
        minRows={1}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

const CreditNoteModal = ({
  card: s,
  opened,
  onClose,
}: {
  card: SupplierCard;
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useSupplierCreditNote();
  const [number, setNumber] = useState('');
  const [issuedOn, setIssuedOn] = useState<string | null>(todayIso());
  const [amount, setAmount] = useState('');
  const [billId, setBillId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const cents = parseEuroToCents(amount);
  const bills = s.ledger.filter(
    (r): r is Extract<LedgerRow, { kind: 'bill' }> => r.kind === 'bill',
  );
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Notë kreditore nga furnitori'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate(
          {
            id: s.id,
            input: {
              number: number.trim(),
              issuedOn: issuedOn!,
              grossCents: cents!,
              billId: billId ? Number(billId) : null,
              note: note.trim() || null,
            },
          },
          {
            onSuccess: () => {
              setNumber('');
              setAmount('');
              setBillId(null);
              setNote('');
              onClose();
            },
          },
        );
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
        value={amount}
        onChange={(e) => setAmount(e.currentTarget.value)}
        error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
      />
      <Select
        label='Për faturën (opsionale)'
        clearable
        searchable
        data={bills.map((b) => ({
          value: String(b.billId),
          label: `${b.ref} · ${formatCents(b.amountCents)}`,
        }))}
        value={billId}
        onChange={setBillId}
      />
      <Textarea
        label='Shënim'
        autosize
        minRows={1}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default SupplierCardPage;
