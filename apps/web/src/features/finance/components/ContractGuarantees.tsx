import {
  Box,
  Button,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconCalendarEvent,
  IconFileText,
  IconPlus,
  IconShieldCheck,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  DayInput,
  DpTable,
  FormModal,
  IconTile,
  SectionHeader,
  TagPill,
} from '@/components/common';
import type { Tone } from '@/config';
import type { TableHeader } from '@/interfaces';
import type { ContractAlarm, Guarantee } from '../api/financeV2';
import { formatCents, formatFinanceDate, parseEuroToCents } from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import {
  useAddGuarantee,
  useCancelGuarantee,
  useContractAlarms,
  useContractGuarantees,
  useGuarantees,
} from '../queries/guarantees';
import { contractPath } from './text';
import { Money, TwoLines } from './ui';

// Bank guarantees (spec 8.7, decision D-8: the block shows only when one is
// recorded) and "Alarmet e kontratave": one alarm per contract end or
// guarantee expiry within contract_reminder_days. Neutral words only.

const KIND_SUGGESTIONS = 'p.sh. Kryerja e punëve, Kthimi i avansit';

const daysText = (n: number) =>
  n === 0 ? 'sot' : n === 1 ? 'nesër' : `për ${n} ditë`;

const stateOf = (g: Guarantee): { label: string; tone: Tone } => {
  if (g.state === 'expired') {
    return {
      label: `Skadoi ${formatFinanceDate(g.expiresOn, false)}`,
      tone: 'neutral',
    };
  }
  if (g.state === 'expiring') {
    return { label: `Skadon ${daysText(g.daysLeft ?? 0)}`, tone: 'warning' };
  }
  return { label: 'Aktive', tone: 'success' };
};

const GuaranteePill = ({ g }: { g: Guarantee }) => {
  const s = stateOf(g);
  return <TagPill label={s.label} tone={s.tone} />;
};

// ---------- Kontratat tab: the block (only when any) and the alarms ----------

/** "Garancitë bankare" on Kontratat; renders nothing until one is recorded. */
export const GuaranteesBlock = () => {
  const navigate = useNavigate();
  const { data: rows = [] } = useGuarantees();
  if (rows.length === 0) return null;
  const total = rows.reduce((a, g) => a + g.amountCents, 0);
  const headers: TableHeader<Guarantee>[] = [
    {
      key: 'kind',
      label: 'Garancia',
      render: (g) => (
        <TwoLines title={g.kind} sub={`${g.contract.number} · ${g.bankName}`} />
      ),
    },
    {
      key: 'amount',
      label: 'Shuma',
      className: 'text-right',
      render: (g) => <Money cents={g.amountCents} strong />,
    },
    {
      key: 'expires',
      label: 'Skadon',
      render: (g) => formatFinanceDate(g.expiresOn),
    },
    { key: 'state', label: 'Gjendja', render: (g) => <GuaranteePill g={g} /> },
  ];
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Garancitë bankare'
        description={`${rows.length} garanci · ${formatCents(total)} gjithsej`}
        order={3}
        size='sm'
        className='mb-2'
      />
      <DpTable
        headers={headers}
        data={rows}
        getRowKey={(g) => g.id}
        minWidth={480}
        onRowClick={(g) => void navigate(contractPath(g.contract.id))}
        rowLabel={(g) => `Hap ${g.contract.number}`}
        emptyText='Asnjë garanci'
      />
    </Card>
  );
};

/** "Alarmet e kontratave": one line per end or expiry in the window. */
export const ContractAlarmsCard = () => {
  const navigate = useNavigate();
  const { data: alarms = [], isError } = useContractAlarms();
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Alarmet e kontratave'
        description='Një njoftim para mbarimit të kontratës ose skadimit të garancisë'
        order={3}
        size='sm'
        className='mb-2'
      />
      {alarms.length === 0 ? (
        <Text className='py-2 text-sub text-secondary'>
          {isError
            ? 'Alarmet nuk u ngarkuan.'
            : 'Asnjë kontratë ose garanci nuk mbaron së shpejti.'}
        </Text>
      ) : (
        <Box className='divide-y divide-line'>
          {alarms.map((a) => (
            <AlarmRow
              key={`${a.kind}-${a.guaranteeId ?? a.contractId}`}
              alarm={a}
              onOpen={() => void navigate(contractPath(a.contractId))}
            />
          ))}
        </Box>
      )}
    </Card>
  );
};

const AlarmRow = ({
  alarm: a,
  onOpen,
}: {
  alarm: ContractAlarm;
  onOpen: () => void;
}) => {
  const isGuarantee = a.kind === 'guarantee_expires';
  const title = isGuarantee
    ? `Garancia «${a.title}» skadon ${daysText(a.daysLeft)}`
    : `Kontrata ${a.contractNumber} mbaron ${daysText(a.daysLeft)}`;
  const sub = [
    formatFinanceDate(a.on),
    isGuarantee ? a.detail : a.title,
    !isGuarantee ? a.detail : a.contractNumber,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Box
      component='button'
      type='button'
      onClick={onOpen}
      className='flex w-full items-center gap-3 py-2.5 text-left hover:bg-surface-hover'
    >
      <IconTile
        icon={isGuarantee ? IconShieldCheck : IconCalendarEvent}
        tone='warning'
        size='sm'
      />
      <Box className='min-w-0 flex-1'>
        <Text className='text-sub font-bold text-default'>{title}</Text>
        <Text className='text-caption text-secondary'>{sub}</Text>
      </Box>
    </Box>
  );
};

// ---------- Contract detail: the card, the form and the cancel ----------

/**
 * "Garancitë bankare" on a contract. Shown when one is recorded; while none
 * is, owners and Financa get a quiet "+ Shto garanci bankare" link instead.
 */
export const ContractGuaranteesCard = ({
  contractId,
  contractNumber,
}: {
  contractId: number;
  contractNumber: string;
}) => {
  const can = useFinanceCan();
  const { data: rows = [], isLoading } = useContractGuarantees(contractId);
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<Guarantee | null>(null);
  if (isLoading) return null;
  const modals = (
    <>
      <GuaranteeModal
        contractId={contractId}
        contractNumber={contractNumber}
        opened={adding}
        onClose={() => setAdding(false)}
      />
      <CancelGuaranteeModal
        guarantee={cancelling}
        onClose={() => setCancelling(null)}
      />
    </>
  );
  if (rows.length === 0) {
    if (!can.writeContracts) return null;
    return (
      <Box>
        <Button
          variant='subtle'
          size='compact-sm'
          leftSection={<IconPlus size={16} />}
          onClick={() => setAdding(true)}
        >
          Shto garanci bankare
        </Button>
        {modals}
      </Box>
    );
  }
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Garancitë bankare'
        order={3}
        size='sm'
        className='mb-2'
        action={
          can.writeContracts ? (
            <Button
              size='compact-sm'
              variant='light'
              leftSection={<IconPlus size={16} />}
              onClick={() => setAdding(true)}
            >
              Shto garanci
            </Button>
          ) : undefined
        }
      />
      <Box className='divide-y divide-line'>
        {rows.map((g) => (
          <Box key={g.id} className='flex items-start gap-3 py-2.5'>
            <IconTile icon={IconFileText} tone='neutral' size='sm' />
            <Box className='min-w-0 flex-1'>
              <Text className='text-sub font-bold text-default'>
                {g.kind} · {formatCents(g.amountCents)}
              </Text>
              <Text className='text-caption text-secondary'>
                {[
                  g.bankName,
                  g.expiresOn
                    ? `skadon ${formatFinanceDate(g.expiresOn)}`
                    : 'pa datë skadimi',
                  g.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {can.writeContracts && (
                <Button
                  variant='subtle'
                  color='neutral'
                  size='compact-xs'
                  className='-ml-2 mt-0.5'
                  onClick={() => setCancelling(g)}
                >
                  Anulo
                </Button>
              )}
            </Box>
            <GuaranteePill g={g} />
          </Box>
        ))}
      </Box>
      {modals}
    </Card>
  );
};

const GuaranteeModal = ({
  contractId,
  contractNumber,
  opened,
  onClose,
}: {
  contractId: number;
  contractNumber: string;
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useAddGuarantee();
  const [kind, setKind] = useState('');
  const [bankName, setBankName] = useState('');
  const [amount, setAmount] = useState('');
  const [issuedOn, setIssuedOn] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!opened) return;
    setKind('');
    setBankName('');
    setAmount('');
    setIssuedOn(null);
    setExpiresOn(null);
    setNote('');
  }, [opened]);

  const cents = parseEuroToCents(amount);
  const datesWrong = !!issuedOn && !!expiresOn && expiresOn < issuedOn;
  const invalid =
    !kind.trim() ||
    !bankName.trim() ||
    cents == null ||
    cents <= 0 ||
    datesWrong;

  const save = () =>
    add.mutate(
      {
        contractId,
        input: {
          kind: kind.trim(),
          bankName: bankName.trim(),
          amountCents: cents!,
          issuedOn,
          expiresOn,
          note: note.trim() || null,
        },
      },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto garanci bankare'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Ruaj garancinë'
      loading={add.isPending}
      disabled={invalid}
    >
      <Text className='text-sub text-secondary'>
        Kontrata {contractNumber}. Skanimin e garancisë e ngarkon te Dokumentet.
      </Text>
      <TextInput
        label='Për çfarë është'
        placeholder={KIND_SUGGESTIONS}
        withAsterisk
        value={kind}
        onChange={(e) => setKind(e.currentTarget.value)}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label='Banka'
          withAsterisk
          value={bankName}
          onChange={(e) => setBankName(e.currentTarget.value)}
        />
        <TextInput
          label='Shuma (€)'
          withAsterisk
          inputMode='decimal'
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
        <DayInput
          label='Lëshuar më'
          clearable
          value={issuedOn}
          onChange={setIssuedOn}
        />
        <DayInput
          label='Skadon më'
          clearable
          value={expiresOn}
          onChange={setExpiresOn}
          error={datesWrong ? 'Skadimi vjen pas datës së lëshimit' : undefined}
        />
      </SimpleGrid>
      <Textarea
        label='Shënim (opsional)'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

const CancelGuaranteeModal = ({
  guarantee: g,
  onClose,
}: {
  guarantee: Guarantee | null;
  onClose: () => void;
}) => {
  const cancel = useCancelGuarantee();
  const [note, setNote] = useState('');
  useEffect(() => setNote(''), [g]);
  const save = () =>
    g && cancel.mutate({ id: g.id, note: note.trim() }, { onSuccess: onClose });
  return (
    <FormModal
      opened={g != null}
      onClose={onClose}
      title='Anulo garancinë'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Anulo garancinë'
      submitColor='danger'
      cancelLabel='Mbylle'
      loading={cancel.isPending}
      disabled={!note.trim()}
    >
      <Text className='text-sub text-secondary'>
        «{g?.kind}» nuk fshihet: mbetet në historik si e anuluar, me shënimin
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
