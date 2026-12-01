import {
  Badge,
  Box,
  Button,
  FileButton,
  SegmentedControl,
  Select,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconFileUpload,
} from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { usePartners, useProjects } from '@/api/queries';
import {
  Callout,
  DayInput,
  SectionLabel,
  Sheet,
  SheetFooter,
  StatusPill,
} from '@/components/common';
import type { IPartner } from '@/interfaces';
import { getApiErrorMessage } from '@/utils';
import { financeV2 } from '../api/financeV2';
import type { Contract, InvoiceReading, SaveWarning } from '../api/types';
import {
  centsToInput,
  formatBp,
  formatCents,
  formatFinanceDate,
  parseEuroToCents,
  READ_MARK,
  SIGNAL,
} from '../format';
import {
  useContracts,
  useCreateClientInvoice,
  useUploadFinanceDocument,
} from '../queries';
import { shareText, signalSourceText } from './text';

type Mode = 'kesti' | 'pa_kontrate';
/** GET /partners returns the whole row; the billing fields are not in the
 *  shared IPartner type yet. */
type BillingPartner = IPartner & {
  nui?: string | null;
  vatNo?: string | null;
  address?: string | null;
};
type Field =
  'prodataNo' | 'issuedOn' | 'description' | 'net' | 'vatBp' | 'prodataDueOn';

const VAT_OPTIONS = [1800, 800, 0].map((bp) => ({
  value: String(bp),
  label: formatBp(bp),
}));

const todayIso = () => new Date().toISOString().slice(0, 10);
const grossOf = (net: number, vatBp: number) =>
  net + Math.round((net * vatBp) / 10_000);

const WARNING_TEXT: Record<SaveWarning['kind'], (c?: number) => string> = {
  over_installment: (c) =>
    `Fatura kalon këstin me ${formatCents(c ?? 0)}. U ruajt, kontrollo planin.`,
  over_contract: (c) =>
    `Faturat kalojnë kontratën me ${formatCents(c ?? 0)}. U ruajt, kontrollo anekset.`,
  totals: () => 'Totali nuk përputhet me shumën pa TVSH + TVSH. U ruajt.',
  lines: () => 'Rreshtat nuk mbledhin shumën pa TVSH. U ruajt.',
};

type Props = {
  opened: boolean;
  onClose: () => void;
  /** Opened from a këst (banner, contract): that këst is picked. */
  installmentId?: number | null;
};

/**
 * "Faturë e re" (8.3): an invoice Pro-Data already issued, added from its
 * PDF. The PDF goes first; the assistant fills the fields ("lexuar").
 * No draft and no internal number: Pro-Data's number is the number.
 */
const NewInvoiceModal = ({ opened, onClose, installmentId }: Props) => {
  const { data: contracts = [] } = useContracts('CLIENT');
  const { data: projects = [] } = useProjects({}, opened);
  const { data: partners = [] } = usePartners(opened);
  const upload = useUploadFinanceDocument();
  const create = useCreateClientInvoice();

  const [mode, setMode] = useState<Mode>('kesti');
  const [kId, setKId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [prodataNo, setProdataNo] = useState('');
  const [issuedOn, setIssuedOn] = useState<string | null>(todayIso());
  const [expectedOn, setExpectedOn] = useState<string | null>(null);
  const [prodataDueOn, setProdataDueOn] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [netText, setNetText] = useState('');
  const [vatBp, setVatBp] = useState('1800');
  const [file, setFile] = useState<File | null>(null);
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [reading, setReading] = useState<'idle' | 'reading' | 'done' | 'off'>(
    'idle',
  );
  const [read, setRead] = useState<Partial<Record<Field, true>>>({});
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<SaveWarning[]>([]);

  // Fresh form on every open.
  useEffect(() => {
    if (!opened) return;
    setMode('kesti');
    setKId(installmentId ? String(installmentId) : null);
    setProjectId(null);
    setPartnerId(null);
    setProdataNo('');
    setIssuedOn(todayIso());
    setExpectedOn(null);
    setProdataDueOn(null);
    setDescription('');
    setNetText('');
    setVatBp('1800');
    setFile(null);
    setDocumentId(null);
    setReading('idle');
    setRead({});
    setError(null);
    setWarnings([]);
  }, [opened, installmentId]);

  /** Every këst that still has something to invoice, with its contract. */
  const allOptions = useMemo(
    () =>
      contracts
        .filter((c) => c.status !== 'FINISHED')
        .flatMap((c) =>
          c.installments
            .filter(
              (k) =>
                k.invoicedGrossCents < k.amountGrossCents ||
                String(k.id) === kId,
            )
            .map((k) => ({ c, k })),
        ),
    [contracts, kId],
  );
  const picked = allOptions.find((o) => String(o.k.id) === kId) ?? null;
  /** Projekti first (8.3): its këste only in the next field. */
  const projectOptions = useMemo(() => {
    const seen = new Map<number, string>();
    for (const { c } of allOptions) {
      if (c.project && !seen.has(c.project.id)) {
        seen.set(c.project.id, c.project.title);
      }
    }
    return [...seen].map(([id, title]) => ({
      value: String(id),
      label: title,
    }));
  }, [allOptions]);
  const options = projectId
    ? allOptions.filter((o) => String(o.c.project?.id) === projectId)
    : allOptions;

  // A këst opened from elsewhere picks its project too.
  useEffect(() => {
    if (mode === 'kesti' && picked?.c.project && !projectId) {
      setProjectId(String(picked.c.project.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.k.id, mode]);

  const pickProject = (v: string | null) => {
    setProjectId(v);
    if (picked && v && String(picked.c.project?.id) !== v) setKId(null);
  };

  // Picking a këst fills what the contract knows (the PDF wins if read).
  useEffect(() => {
    if (!picked) return;
    const { c, k } = picked;
    const leftGross = Math.max(0, k.amountGrossCents - k.invoicedGrossCents);
    const net = Math.round((leftGross * 10_000) / (10_000 + c.vatBp));
    if (!read.description) {
      setDescription(
        `${k.label} (${shareText(k.shareBp)}) sipas kontratës ${c.number}`,
      );
    }
    if (!read.net) setNetText(centsToInput(net));
    if (!read.vatBp) setVatBp(String(c.vatBp));
    // Only when the këst changes, not on every reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.k.id]);

  const netCents = parseEuroToCents(netText);
  const vat = Number(vatBp);
  const grossCents = netCents == null ? null : grossOf(netCents, vat);

  const clientOf = (c: Contract | undefined) => c?.partner ?? null;
  const client =
    mode === 'kesti'
      ? clientOf(picked?.c)
      : (partners.find((p) => String(p.id) === partnerId) ??
        (projectId
          ? (projects.find((p) => String(p.id) === projectId)?.client ?? null)
          : null));
  const billing = client
    ? ((partners as BillingPartner[]).find((p) => p.id === client.id) ?? null)
    : null;
  const missing = [
    !billing?.nui && 'numri fiskal',
    !billing?.vatNo && 'numri i TVSH-së',
    !billing?.address && 'adresa',
  ].filter(Boolean) as string[];

  /** "Ngjarja: …" (8.3): what makes the këst ready, or what made it. */
  const event = picked
    ? picked.k.readyAt
      ? `Ngjarja: ${signalSourceText(picked.k.readySource) ?? SIGNAL[picked.k.signal]} · gati më ${formatFinanceDate(picked.k.readyAt.slice(0, 10), false)}`
      : `Ngjarja: ${SIGNAL[picked.k.signal] ?? picked.k.signal}${picked.k.phaseRef ? ` · ${picked.k.phaseRef}` : ''} · ende pa ndodhur`
    : null;

  /** "Pas kësaj fature mbeten … neto pa faturuar në këtë kontratë." */
  const leftAfter = useMemo(() => {
    if (!picked || grossCents == null) return null;
    const { c } = picked;
    const leftGross = c.grossWithAnnexesCents - c.invoicedCents - grossCents;
    const net = Math.round((leftGross * 10_000) / (10_000 + c.vatBp));
    const next = c.installments.find(
      (k) => k.no > picked.k.no && k.invoicedGrossCents < k.amountGrossCents,
    );
    return { net, next };
  }, [picked, grossCents]);

  const applyReading = (r: InvoiceReading) => {
    const f = r.fields;
    const marks: Partial<Record<Field, true>> = {};
    if (f.prodataNo) {
      setProdataNo(f.prodataNo);
      marks.prodataNo = true;
    }
    if (f.issuedOn) {
      setIssuedOn(f.issuedOn);
      marks.issuedOn = true;
    }
    if (f.prodataDueOn) {
      setProdataDueOn(f.prodataDueOn);
      marks.prodataDueOn = true;
    }
    if (f.description) {
      setDescription(f.description);
      marks.description = true;
    }
    if (f.netCents != null) {
      setNetText(centsToInput(f.netCents));
      marks.net = true;
    }
    if (f.vatBp != null) {
      setVatBp(String(f.vatBp));
      marks.vatBp = true;
    }
    if (mode === 'pa_kontrate' && f.clientName) {
      const name = f.clientName.toLowerCase();
      const match = partners.find((p) => p.name.toLowerCase() === name);
      if (match) setPartnerId(String(match.id));
    }
    setRead(marks);
  };

  const onFile = async (f: File | null) => {
    if (!f) return;
    setFile(f);
    setError(null);
    try {
      const doc = await upload.mutateAsync({
        file: f,
        type: 'CLIENT_INVOICE',
        projectId:
          picked?.c.project?.id ?? (projectId ? Number(projectId) : undefined),
      });
      setDocumentId(doc.id);
      setReading('reading');
      try {
        const r = await financeV2.readInvoice(doc.id);
        if (r.available) {
          applyReading(r);
          setReading('done');
        } else setReading('off');
      } catch {
        setReading('off');
      }
    } catch (e) {
      setFile(null);
      setError(getApiErrorMessage(e));
    }
  };

  const mark = (field: Field) =>
    read[field] ? (
      <Badge
        size='xs'
        variant='light'
        color='success'
        leftSection={<IconCheck size={10} />}
        className='ml-1 align-middle normal-case'
      >
        {READ_MARK.read}
      </Badge>
    ) : null;

  const problems: string[] = [];
  if (!prodataNo.trim()) problems.push('Numri zyrtar (Pro-Data) mungon');
  if (!issuedOn) problems.push('Data e lëshimit mungon');
  if (netCents == null || netCents < 0) {
    problems.push('Shuma pa TVSH nuk lexohet');
  }
  if (mode === 'kesti' && !picked) problems.push('Zgjidh kontratën dhe kësti');
  if (mode === 'pa_kontrate' && !client) problems.push('Zgjidh klientin');

  const submit = () => {
    if (problems.length) {
      setError(problems.join('. '));
      return;
    }
    setError(null);
    create.mutate(
      {
        prodataNo: prodataNo.trim(),
        installmentId: mode === 'kesti' ? picked!.k.id : null,
        projectId:
          mode === 'kesti'
            ? (picked!.c.project?.id ?? null)
            : projectId
              ? Number(projectId)
              : null,
        partnerId:
          mode === 'kesti'
            ? (picked!.c.partner?.id ?? null)
            : (client?.id ?? null),
        issuedOn: issuedOn!,
        description: description.trim() || null,
        netCents: netCents!,
        vatBp: vat,
        grossCents: grossCents!,
        expectedOn,
        prodataDueOn,
        documentId,
      },
      {
        onSuccess: (r) => {
          if (r.warnings.length) setWarnings(r.warnings);
          else onClose();
        },
      },
    );
  };

  if (warnings.length) {
    return (
      <Sheet opened={opened} onClose={onClose} title='Fatura u ruajt'>
        <Callout tone='warning' title='Kontrollo'>
          {warnings.map((w) => (
            <Text key={w.kind} className='text-sub'>
              {WARNING_TEXT[w.kind](w.cents)}
            </Text>
          ))}
        </Callout>
        <SheetFooter>
          <Button size='md' onClick={onClose}>
            Në rregull
          </Button>
        </SheetFooter>
      </Sheet>
    );
  }

  const leftInKest = picked
    ? Math.max(0, picked.k.amountGrossCents - picked.k.invoicedGrossCents)
    : null;
  const fiscal = [
    billing?.nui && `NUI ${billing.nui}`,
    billing?.vatNo && `TVSH ${billing.vatNo}`,
    billing?.address,
  ].filter(Boolean) as string[];

  return (
    <Sheet opened={opened} onClose={onClose} title='Faturë e re' size='xl'>
      <Box className='flex flex-col gap-6'>
        <Box>
          <Text className='mb-3 text-sub text-secondary'>
            Fatura lëshohet në Pro-Data. Këtu shtohet nga PDF-ja e saj.
          </Text>
          <SegmentedControl
            fullWidth
            value={mode}
            onChange={(v) => setMode(v as Mode)}
            data={[
              { value: 'kesti', label: 'Nga kësti i kontratës' },
              { value: 'pa_kontrate', label: 'Faturë pa kontratë' },
            ]}
          />
        </Box>

        {/* 1. The PDF: the assistant fills the fields from it. */}
        <Box component='section'>
          <SectionLabel>PDF-ja nga Pro-Data</SectionLabel>
          <Box className='flex flex-wrap items-center gap-3 rounded-tile border border-dashed border-line-strong p-4'>
            <IconFileUpload size={22} aria-hidden className='text-secondary' />
            <Box className='min-w-0 flex-1'>
              <Text className='text-sub font-bold text-default'>
                {file ? file.name : 'Ngarko PDF-në e faturës'}
              </Text>
              <Text className='text-caption text-secondary'>
                {file
                  ? reading === 'reading'
                    ? 'Asistenti po e lexon…'
                    : reading === 'done'
                      ? 'U lexua. Kontrollo fushat e shënuara.'
                      : reading === 'off'
                        ? 'Plotësoje me dorë.'
                        : 'Po ngarkohet…'
                  : 'Asistenti plotëson fushat, ti i kontrollon. Pa PDF fatura del te Dokumentet → «Mungojnë».'}
              </Text>
            </Box>
            <FileButton
              onChange={(f) => void onFile(f)}
              accept='application/pdf,image/*'
            >
              {(props) => (
                <Button
                  {...props}
                  variant='default'
                  loading={upload.isPending || reading === 'reading'}
                >
                  {file ? 'Ndrysho skedarin' : 'Zgjidh skedarin'}
                </Button>
              )}
            </FileButton>
          </Box>
        </Box>

        {/* 2. Who is invoiced: the këst (or the client) and their data. */}
        <Box component='section'>
          <SectionLabel>
            {mode === 'kesti' ? 'Kontrata dhe kësti' : 'Klienti'}
          </SectionLabel>
          {mode === 'kesti' ? (
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Select
                label='Projekti'
                searchable
                clearable
                placeholder='Të gjitha projektet'
                nothingFoundMessage='Asnjë projekt me kësti pa faturuar'
                data={projectOptions}
                value={projectId}
                onChange={pickProject}
              />
              <Select
                label='Kësti'
                withAsterisk
                searchable
                placeholder='Zgjidh kësti'
                nothingFoundMessage='Asnjë kësti pa faturuar'
                data={options.map(({ c, k }) => ({
                  value: String(k.id),
                  label: `${projectId ? '' : `${c.project?.title ?? c.number} · `}${c.number} · ${k.label} – ${shareText(k.shareBp)}`,
                }))}
                value={kId}
                onChange={setKId}
                description={event ?? undefined}
                inputWrapperOrder={['label', 'input', 'description']}
              />
            </SimpleGrid>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Select
                label='Projekti (opsional)'
                searchable
                clearable
                placeholder='Pa projekt'
                data={projects.map((p) => ({
                  value: String(p.id),
                  label: `${p.title} · ${p.client.name}`,
                }))}
                value={projectId}
                onChange={setProjectId}
              />
              <Select
                label='Klienti'
                withAsterisk
                searchable
                placeholder={projectId ? 'Nga projekti' : 'Zgjidh klientin'}
                data={partners.map((p) => ({
                  value: String(p.id),
                  label: p.name,
                }))}
                value={partnerId}
                onChange={setPartnerId}
              />
            </SimpleGrid>
          )}

          {client && (
            <Box className='mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-tile bg-surface-muted px-4 py-3 ring-1 ring-line'>
              <Box className='min-w-0 flex-1'>
                <Text className='text-sub font-bold text-default'>
                  {client.name}
                </Text>
                <Text className='text-caption text-secondary'>
                  {fiscal.length
                    ? fiscal.join(' · ')
                    : 'Klienti nga regjistri, pa të dhëna faturimi'}
                </Text>
              </Box>
              <StatusPill
                size='sm'
                look={
                  missing.length === 0
                    ? {
                        label: 'Të dhënat e faturimit të plota',
                        tone: 'success',
                        icon: IconCircleCheck,
                      }
                    : {
                        label: `Mungon: ${missing.join(', ')}`,
                        tone: 'warning',
                        icon: IconAlertTriangle,
                      }
                }
              />
            </Box>
          )}
        </Box>

        {/* 3. The invoice itself, as Pro-Data issued it. */}
        <Box component='section'>
          <SectionLabel>Fatura</SectionLabel>
          <Box className='flex flex-col gap-3'>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <TextInput
                label={<>Numri zyrtar (Pro-Data) {mark('prodataNo')}</>}
                withAsterisk
                placeholder='p.sh. 170/2026'
                value={prodataNo}
                onChange={(e) => setProdataNo(e.currentTarget.value)}
              />
              <DayInput
                label={<>Data e lëshimit {mark('issuedOn')}</>}
                withAsterisk
                value={issuedOn}
                onChange={setIssuedOn}
              />
              <DayInput
                label='Data e pritur'
                placeholder='Opsionale'
                description='Vetëm për parashikimin e parave, nuk është afat.'
                inputWrapperOrder={['label', 'input', 'description']}
                clearable
                value={expectedOn}
                onChange={setExpectedOn}
              />
            </SimpleGrid>

            <Textarea
              label={<>Përshkrimi {mark('description')}</>}
              autosize
              minRows={1}
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
            />

            <Box className='grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]'>
              <TextInput
                label={<>Shuma pa TVSH (€) {mark('net')}</>}
                withAsterisk
                inputMode='decimal'
                placeholder='p.sh. 150000.00'
                value={netText}
                onChange={(e) => setNetText(e.currentTarget.value)}
                error={
                  netText && netCents == null ? 'Shuma nuk lexohet' : undefined
                }
                description={
                  leftInKest != null
                    ? `E mbetur në këst: ${formatCents(leftInKest)} me TVSH`
                    : undefined
                }
                inputWrapperOrder={['label', 'input', 'description', 'error']}
              />
              <Select
                label={<>Norma e TVSH-së {mark('vatBp')}</>}
                data={VAT_OPTIONS}
                value={vatBp}
                onChange={(v) => v && setVatBp(v)}
                allowDeselect={false}
              />
            </Box>

            {/* The sum, on one line: net + VAT = what the client pays. */}
            <Box className='grid grid-cols-3 divide-x divide-line rounded-tile bg-surface-muted ring-1 ring-line'>
              <Total label='Pa TVSH' value={netCents} />
              <Total
                label={`TVSH ${formatBp(vat)}`}
                value={
                  netCents == null ? null : grossOf(netCents, vat) - netCents
                }
              />
              <Total label='Totali për pagesë' value={grossCents} strong />
            </Box>
          </Box>
        </Box>

        {error && (
          <Callout tone='danger' role='alert'>
            {error}
          </Callout>
        )}
      </Box>

      <SheetFooter
        summary={
          leftAfter ? (
            <>
              Pas kësaj fature mbeten{' '}
              <strong>{formatCents(Math.max(0, leftAfter.net))}</strong> neto pa
              faturuar në këtë kontratë
              {leftAfter.next ? ` (${leftAfter.next.label})` : ''}.
            </>
          ) : undefined
        }
      >
        <Button variant='default' size='md' onClick={onClose}>
          Anulo
        </Button>
        <Button
          size='md'
          leftSection={<IconCheck size={18} aria-hidden />}
          onClick={submit}
          loading={create.isPending}
          disabled={upload.isPending}
        >
          Ruaj faturën
        </Button>
      </SheetFooter>
    </Sheet>
  );
};

const Total = ({
  label,
  value,
  strong,
}: {
  label: string;
  value: number | null;
  strong?: boolean;
}) => (
  <Box className='min-w-0 px-4 py-3'>
    <Text
      className={`text-caption ${strong ? 'font-semibold text-default' : 'text-secondary'}`}
    >
      {label}
    </Text>
    <Text
      className={`tabular-nums ${strong ? 'text-lead font-extrabold text-default' : 'text-sub font-semibold text-default'}`}
    >
      {value == null ? '—' : formatCents(value)}
    </Text>
  </Box>
);

export default NewInvoiceModal;
