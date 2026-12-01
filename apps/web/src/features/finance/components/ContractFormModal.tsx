import {
  ActionIcon,
  Box,
  Button,
  Select,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconPlus,
  IconTrash,
  IconCircleCheck,
  IconAlertTriangle,
} from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { usePartners, useProjects, useSuppliers } from '@/api/queries';
import { Callout, DayInput, FormModal, StatusPill } from '@/components/common';
import { PROJECT_STAGES } from '@/config';
import type {
  ContractType,
  InstallmentPlanInput,
  InstallmentSignal,
} from '../api/types';
import {
  CONTRACT_TYPE,
  formatBp,
  formatCents,
  parseEuroToCents,
} from '../format';
import { useCreateContract } from '../queries';

type Row = {
  key: number;
  label: string;
  share: string;
  signal: InstallmentSignal;
  phaseRef: string | null;
  expectedOn: string | null;
};

const VAT_OPTIONS = [1800, 800, 0].map((bp) => ({
  value: String(bp),
  label: formatBp(bp),
}));

/** Every project step a këst can wait for ("checklist:4.3"). */
const PHASE_OPTIONS = PROJECT_STAGES.flatMap((s) =>
  s.steps.map((step) => ({
    value: `checklist:${step.code}`,
    label: `${step.code} ${step.label} · ${s.label}`,
  })),
);

const SIGNAL_OPTIONS: { value: InstallmentSignal; label: string }[] = [
  { value: 'SIGNING', label: 'Nënshkrimi i kontratës' },
  { value: 'PHASE', label: 'Një hap i projektit' },
  { value: 'MANUAL', label: 'Me dorë (pronari)' },
];

let nextKey = 1;
const row = (label: string, share: string, signal: InstallmentSignal): Row => ({
  key: nextKey++,
  label,
  share,
  signal,
  phaseRef: null,
  expectedOn: null,
});

/** "30" / "12,5" → basis points; null if not a share. */
const shareToBp = (text: string) => {
  const n = Number(text.replace(',', '.').replace('%', '').trim());
  return Number.isFinite(n) && n > 0 && n <= 100 ? Math.round(n * 100) : null;
};

/**
 * Splits the gross by the shares; the last këst takes the rounding cents,
 * so the plan always adds up to the contract (spec 6.1).
 */
const splitGross = (grossCents: number, sharesBp: number[]) => {
  const amounts = sharesBp.map((bp) => Math.round((grossCents * bp) / 10_000));
  const total = sharesBp.reduce((a, b) => a + b, 0);
  if (amounts.length && total === 10_000) {
    const drift = grossCents - amounts.reduce((a, b) => a + b, 0);
    amounts[amounts.length - 1] = (amounts.at(-1) ?? 0) + drift;
  }
  return amounts;
};

/** "Kontratë e re": the contract and, for a client, its payment plan. */
const ContractFormModal = ({
  opened,
  onClose,
  onSaved,
  preset,
}: {
  opened: boolean;
  onClose: () => void;
  onSaved?: (id: number) => void;
  /** A client contract for this project (decision 5: "Shto kontratën"). */
  preset?: { projectId: number; partnerId: number } | null;
}) => {
  const { data: projects = [] } = useProjects({}, opened);
  const { data: partners = [] } = usePartners(opened);
  const { data: suppliers = [] } = useSuppliers(opened);
  const create = useCreateContract();

  const [type, setType] = useState<ContractType>('CLIENT');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [number, setNumber] = useState('');
  const [netText, setNetText] = useState('');
  const [vatBp, setVatBp] = useState('1800');
  const [signedOn, setSignedOn] = useState<string | null>(null);
  const [endsOn, setEndsOn] = useState<string | null>(null);
  const [terms, setTerms] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!opened) return;
    setType('CLIENT');
    setProjectId(preset ? String(preset.projectId) : null);
    setPartnerId(preset ? String(preset.partnerId) : null);
    setSupplierId(null);
    setNumber('');
    setNetText('');
    setVatBp('1800');
    setSignedOn(null);
    setEndsOn(null);
    setTerms('');
    setRows([
      row('Avansi', '30', 'SIGNING'),
      row('Pas montimit', '60', 'PHASE'),
      row('Pas dorëzimit', '10', 'PHASE'),
    ]);
    setError(null);
    // The preset is read when the dialog opens, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const isClient = type === 'CLIENT';
  const netCents = parseEuroToCents(netText);
  const vat = Number(vatBp);
  const grossCents =
    netCents == null ? null : netCents + Math.round((netCents * vat) / 10_000);
  const sharesBp = rows.map((r) => shareToBp(r.share));
  const sharesOk = sharesBp.every((b) => b != null);
  const sumBp = sharesBp.reduce<number>((a, b) => a + (b ?? 0), 0);
  const amounts = useMemo(
    () =>
      grossCents != null && sharesOk
        ? splitGross(grossCents, sharesBp)
        : rows.map(() => null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grossCents, sharesOk, sharesBp.join(',')],
  );
  const planOk = sharesOk && sumBp === 10_000;
  const project = projects.find((p) => String(p.id) === projectId);

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = () => {
    const problems: string[] = [];
    if (netCents == null || netCents <= 0) {
      problems.push('Vlera pa TVSH mungon');
    }
    if (isClient && !projectId) problems.push('Zgjidh projektin');
    if (isClient && rows.length > 0 && !planOk) {
      problems.push('Pjesët e kësteve duhet të bëjnë 100%');
    }
    if (isClient && rows.some((r) => r.signal === 'PHASE' && !r.phaseRef)) {
      problems.push('Zgjidh hapin e projektit për çdo këst me sinjal fazë');
    }
    if (problems.length) {
      setError(problems.join('. '));
      return;
    }
    setError(null);
    const installments: InstallmentPlanInput[] | undefined = isClient
      ? rows.map((r, i) => ({
          label: r.label.trim() || `Kësti ${i + 1}`,
          shareBp: sharesBp[i] ?? null,
          amountGrossCents: amounts[i] as number,
          signal: r.signal,
          phaseRef: r.signal === 'PHASE' ? r.phaseRef : null,
          expectedOn: r.expectedOn,
        }))
      : undefined;
    create.mutate(
      {
        type,
        number: number.trim() || undefined,
        projectId: projectId ? Number(projectId) : null,
        partnerId: partnerId ? Number(partnerId) : null,
        supplierId: supplierId ? Number(supplierId) : null,
        netCents: netCents!,
        vatBp: vat,
        signedOn,
        endsOn,
        terms: terms.trim() || null,
        installments,
      },
      {
        onSuccess: (c) => {
          onClose();
          onSaved?.(c.id);
        },
      },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Kontratë e re'
      size='xl'
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      submitLabel='Ruaj kontratën'
      loading={create.isPending}
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Select
          label='Lloji'
          withAsterisk
          allowDeselect={false}
          data={Object.entries(CONTRACT_TYPE).map(([value, label]) => ({
            value,
            label,
          }))}
          value={type}
          onChange={(v) => v && setType(v as ContractType)}
        />
        <TextInput
          label='Numri'
          placeholder='Vendoset vetë: KT-2026-…'
          value={number}
          onChange={(e) => setNumber(e.currentTarget.value)}
        />
        <Select
          label={isClient ? 'Projekti' : 'Projekti (opsional)'}
          withAsterisk={isClient}
          searchable
          clearable
          data={projects.map((p) => ({
            value: String(p.id),
            label: `${p.title} · ${p.client.name}`,
          }))}
          value={projectId}
          onChange={setProjectId}
        />
        {isClient ||
        type === 'BANK' ||
        type === 'INSURANCE' ||
        type === 'SERVICE' ? (
          <Select
            label='Pala'
            searchable
            clearable
            placeholder={
              project ? `${project.client.name} (nga projekti)` : 'Zgjidh'
            }
            data={partners.map((p) => ({ value: String(p.id), label: p.name }))}
            value={partnerId}
            onChange={setPartnerId}
          />
        ) : (
          <Select
            label='Furnitori'
            searchable
            clearable
            data={suppliers.map((s) => ({
              value: String(s.id),
              label: s.name,
            }))}
            value={supplierId}
            onChange={setSupplierId}
          />
        )}
        <TextInput
          label='Vlera pa TVSH (€)'
          withAsterisk
          inputMode='decimal'
          placeholder='p.sh. 750000'
          value={netText}
          onChange={(e) => setNetText(e.currentTarget.value)}
          error={netText && netCents == null ? 'Shuma nuk lexohet' : undefined}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          description={
            grossCents != null
              ? `Me TVSH: ${formatCents(grossCents)}`
              : undefined
          }
        />
        <Select
          label='TVSH'
          allowDeselect={false}
          data={VAT_OPTIONS}
          value={vatBp}
          onChange={(v) => v && setVatBp(v)}
        />
        <DayInput
          label='Nënshkruar më'
          description='Me datë: kontrata është aktive dhe këstet me sinjal nënshkrimi bëhen gati.'
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          clearable
          value={signedOn}
          onChange={setSignedOn}
        />
        <DayInput
          label='Skadon më (opsionale)'
          clearable
          value={endsOn}
          onChange={setEndsOn}
        />
      </SimpleGrid>

      {isClient && (
        <Box>
          <Box className='mb-2 flex items-center justify-between gap-3'>
            <Text className='text-lead font-bold text-default'>
              Plani i pagesave
            </Text>
            {rows.length > 0 && (
              <StatusPill
                size='sm'
                look={
                  planOk
                    ? {
                        label: '100% · përputhet me kontratën',
                        tone: 'success',
                        icon: IconCircleCheck,
                      }
                    : {
                        label: `${(sumBp / 100).toLocaleString('sq-AL')}% · duhet 100%`,
                        tone: 'danger',
                        icon: IconAlertTriangle,
                      }
                }
              />
            )}
          </Box>
          <Box className='flex flex-col gap-3'>
            {rows.map((r, i) => (
              <Box
                key={r.key}
                className='grid gap-2 rounded-tile bg-surface-muted p-3 ring-1 ring-line sm:grid-cols-[1.3fr_80px_1fr_1.4fr_auto]'
              >
                <TextInput
                  label={`Kësti ${i + 1}`}
                  value={r.label}
                  onChange={(e) =>
                    update(r.key, { label: e.currentTarget.value })
                  }
                />
                <TextInput
                  label='Pjesa %'
                  inputMode='decimal'
                  value={r.share}
                  onChange={(e) =>
                    update(r.key, { share: e.currentTarget.value })
                  }
                  error={r.share && sharesBp[i] == null ? ' ' : undefined}
                  inputWrapperOrder={['label', 'input', 'description', 'error']}
                  description={
                    amounts[i] != null ? formatCents(amounts[i]) : undefined
                  }
                />
                <Select
                  label='Sinjali'
                  allowDeselect={false}
                  data={SIGNAL_OPTIONS}
                  value={r.signal}
                  onChange={(v) =>
                    v && update(r.key, { signal: v as InstallmentSignal })
                  }
                />
                {r.signal === 'PHASE' ? (
                  <Select
                    label='Kur kryhet hapi'
                    searchable
                    data={PHASE_OPTIONS}
                    value={r.phaseRef}
                    onChange={(v) => update(r.key, { phaseRef: v })}
                  />
                ) : (
                  <DayInput
                    label='Data e pritur (opsionale)'
                    clearable
                    value={r.expectedOn}
                    onChange={(v) => update(r.key, { expectedOn: v })}
                  />
                )}
                <ActionIcon
                  variant='subtle'
                  color='neutral'
                  aria-label={`Hiq kësti ${i + 1}`}
                  className='self-end'
                  onClick={() =>
                    setRows((rs) => rs.filter((x) => x.key !== r.key))
                  }
                >
                  <IconTrash size={18} />
                </ActionIcon>
              </Box>
            ))}
          </Box>
          <Button
            mt='sm'
            variant='default'
            size='compact-md'
            leftSection={<IconPlus size={16} />}
            onClick={() =>
              setRows((rs) => [
                ...rs,
                row(`Kësti ${rs.length + 1}`, '', 'MANUAL'),
              ])
            }
          >
            Shto këst
          </Button>
        </Box>
      )}

      <Textarea
        label='Kushtet kryesore (opsionale)'
        autosize
        minRows={2}
        value={terms}
        onChange={(e) => setTerms(e.currentTarget.value)}
      />

      {error && (
        <Callout tone='danger' role='alert'>
          {error}
        </Callout>
      )}
    </FormModal>
  );
};

export default ContractFormModal;
