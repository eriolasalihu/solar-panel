import {
  ActionIcon,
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
  IconCheck,
  IconFileUpload,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjects, useShipments } from '@/api/queries';
import {
  Callout,
  DayInput,
  FormModal,
  SectionLabel,
  Sheet,
  SheetFooter,
} from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import {
  moneyOut,
  type BillDetail,
  type BillReading,
  type BillTag,
} from '../api/moneyOut';
import {
  centsToInput,
  formatCents,
  parseEuroToCents,
  READ_MARK,
} from '../format';
import { useUploadFinanceDocument } from '../queries';
import {
  useCategories,
  useCreateBill,
  useSupplierOptions,
} from '../queries/moneyOut';
import { billPath, todayIso } from './text';
import { BillPill } from './ui';

type Field =
  | 'supplier'
  | 'supplierNo'
  | 'issuedOn'
  | 'net'
  | 'vat'
  | 'gross'
  | 'iban'
  | 'description'
  | 'tag'
  | 'project'
  | 'category';

type LineRow = {
  key: number;
  description: string;
  qty: string;
  unit: string;
  unitPrice: string;
  net: string;
};

const NEW = 'new';

/** "12.3456" → cents with up to two decimals (unit prices can be fractions of a cent). */
const parseUnitCents = (text: string): number | null => {
  const s = text.replace(/[€\s]/g, '').replace(',', '.');
  if (!s || !/^\d*\.?\d*$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 10_000) / 100 : null;
};
const parseQty = (text: string): number | null => {
  const s = text.replace(/\s/g, '').replace(',', '.');
  if (!s || !/^\d*\.?\d*$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

let lineKey = 1;
const emptyLine = (): LineRow => ({
  key: lineKey++,
  description: '',
  qty: '',
  unit: '',
  unitPrice: '',
  net: '',
});

type Props = {
  opened: boolean;
  onClose: () => void;
  /** A file dropped on the banner: uploaded and read on open. */
  initialFile?: File | null;
};

/**
 * "Faturë e re e furnitorit" (8.4/7.1): the PDF goes first, the assistant
 * reads it, Erza confirms and chooses where it goes. Saving runs the check
 * at once: the bill comes back "Në rregull" or "Kontestuar".
 */
const NewBillModal = ({ opened, onClose, initialFile }: Props) => {
  const navigate = useNavigate();
  const { data: suppliers = [] } = useSupplierOptions(opened);
  const { data: categories = [] } = useCategories(opened);
  const { data: projects = [] } = useProjects({}, opened);
  const { data: shipments = [] } = useShipments(opened);
  const upload = useUploadFinanceDocument();
  const create = useCreateBill();

  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newNui, setNewNui] = useState('');
  const [supplierNo, setSupplierNo] = useState('');
  const [issuedOn, setIssuedOn] = useState<string | null>(todayIso());
  const [receivedOn, setReceivedOn] = useState<string | null>(todayIso());
  const [netText, setNetText] = useState('');
  const [vatText, setVatText] = useState('');
  const [grossText, setGrossText] = useState('');
  const [tag, setTag] = useState<BillTag>('PROJECT');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [shipmentId, setShipmentId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [iban, setIban] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<LineRow[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [reading, setReading] = useState<'idle' | 'reading' | 'done' | 'off'>(
    'idle',
  );
  const [read, setRead] = useState<Partial<Record<Field, true>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{
    bill: BillDetail;
    warnings: { code: string; message: string }[];
  } | null>(null);

  useEffect(() => {
    if (!opened) return;
    setSupplierId(null);
    setNewName('');
    setNewNui('');
    setSupplierNo('');
    setIssuedOn(todayIso());
    setReceivedOn(todayIso());
    setNetText('');
    setVatText('');
    setGrossText('');
    setTag('PROJECT');
    setProjectId(null);
    setShipmentId(null);
    setCategoryId(null);
    setIban('');
    setDescription('');
    setLines([]);
    setFile(null);
    setDocumentId(null);
    setReading('idle');
    setRead({});
    setError(null);
    setSaved(null);
    if (initialFile) void onFile(initialFile);
    // A fresh form on every open; onFile only reads setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, initialFile]);

  const applyReading = (r: BillReading) => {
    const f = r.fields;
    const marks: Partial<Record<Field, true>> = {};
    if (r.proposal?.supplier) {
      setSupplierId(String(r.proposal.supplier.id));
      marks.supplier = true;
    } else if (r.proposal?.newSupplier || f.supplierName) {
      setSupplierId(NEW);
      setNewName(r.proposal?.newSupplier ?? f.supplierName ?? '');
      setNewNui(f.supplierNui ?? '');
      marks.supplier = true;
    }
    if (f.supplierNo) {
      setSupplierNo(f.supplierNo);
      marks.supplierNo = true;
    }
    if (f.issuedOn) {
      setIssuedOn(f.issuedOn);
      marks.issuedOn = true;
    }
    if (f.netCents != null) {
      setNetText(centsToInput(f.netCents));
      marks.net = true;
    }
    if (f.vatCents != null) {
      setVatText(centsToInput(f.vatCents));
      marks.vat = true;
    }
    if (f.grossCents != null) {
      setGrossText(centsToInput(f.grossCents));
      marks.gross = true;
    }
    if (f.iban) {
      setIban(f.iban);
      marks.iban = true;
    }
    if (f.description) {
      setDescription(f.description);
      marks.description = true;
    }
    if (r.proposal?.tag) {
      setTag(r.proposal.tag);
      marks.tag = true;
    }
    if (r.proposal?.projectId) {
      setProjectId(String(r.proposal.projectId));
      marks.project = true;
    }
    if (r.proposal?.categoryId) {
      setCategoryId(String(r.proposal.categoryId));
      marks.category = true;
    }
    if (r.lines.length) {
      setLines(
        r.lines.map((l) => ({
          key: lineKey++,
          description: l.description,
          qty: String(l.qty),
          unit: l.unit ?? '',
          unitPrice: String(l.unitPriceCents / 100),
          net: centsToInput(l.netCents),
        })),
      );
    }
    setRead(marks);
  };

  async function onFile(f: File | null) {
    if (!f) return;
    setFile(f);
    setError(null);
    try {
      const doc = await upload.mutateAsync({ file: f, type: 'BILL' });
      setDocumentId(doc.id);
      setReading('reading');
      try {
        const r = await moneyOut.readBill(doc.id);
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
  }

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

  const netCents = parseEuroToCents(netText);
  const vatCents = vatText.trim() ? parseEuroToCents(vatText) : 0;
  const grossTyped = grossText.trim() ? parseEuroToCents(grossText) : null;
  const grossCents =
    grossTyped ??
    (netCents != null && vatCents != null ? netCents + vatCents : null);

  const parsedLines = lines
    .filter((l) => l.description.trim() || l.net.trim())
    .map((l) => {
      const qty = parseQty(l.qty);
      const unitPriceCents = parseUnitCents(l.unitPrice);
      const typedNet = l.net.trim() ? parseEuroToCents(l.net) : null;
      const net =
        typedNet ??
        (qty != null && unitPriceCents != null
          ? Math.round(qty * unitPriceCents)
          : null);
      return { l, qty, unitPriceCents, net };
    });
  const badLine = parsedLines.some(
    (p) =>
      !p.l.description.trim() ||
      p.qty == null ||
      p.unitPriceCents == null ||
      p.net == null,
  );

  const problems: string[] = [];
  if (!supplierId) problems.push('Zgjidh furnitorin');
  if (supplierId === NEW && !newName.trim()) {
    problems.push('Shkruaj emrin e furnitorit të ri');
  }
  if (!supplierNo.trim()) problems.push('Numri i faturës mungon');
  if (!issuedOn) problems.push('Data e faturës mungon');
  if (netCents == null) problems.push('Shuma pa TVSH nuk lexohet');
  if (vatCents == null) problems.push('TVSH-ja nuk lexohet');
  if (grossCents == null) problems.push('Totali nuk lexohet');
  if (tag === 'PROJECT' && !projectId) {
    problems.push('Fatura për projekt ka nevojë për projektin');
  }
  if (badLine) {
    problems.push('Çdo rresht ka nevojë për përshkrim, sasi dhe çmim');
  }

  const submit = () => {
    if (problems.length) {
      setError(problems.join('. '));
      return;
    }
    setError(null);
    create.mutate(
      {
        supplierId: supplierId === NEW ? null : Number(supplierId),
        newSupplierName: supplierId === NEW ? newName.trim() : null,
        newSupplierNui: supplierId === NEW ? newNui.trim() || null : null,
        supplierNo: supplierNo.trim(),
        issuedOn: issuedOn!,
        receivedOn,
        netCents: netCents!,
        vatCents: vatCents!,
        grossCents: grossCents!,
        tag,
        projectId: tag === 'PROJECT' && projectId ? Number(projectId) : null,
        shipmentId: tag === 'STOCK' && shipmentId ? Number(shipmentId) : null,
        categoryId: categoryId ? Number(categoryId) : null,
        description: description.trim() || null,
        ibanOnBill: iban.replace(/\s/g, '') || null,
        documentId,
        lines: parsedLines.map((p) => ({
          description: p.l.description.trim(),
          qty: p.qty!,
          unit: p.l.unit.trim() || null,
          unitPriceCents: p.unitPriceCents!,
          netCents: p.net!,
        })),
        readFields: Object.keys(read),
      },
      { onSuccess: (r) => setSaved(r) },
    );
  };

  const setLine = (key: number, patch: Partial<LineRow>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  if (saved) {
    const b = saved.bill;
    const contested = b.status === 'kontestuar';
    return (
      <Sheet opened={opened} onClose={onClose} title='Fatura u ruajt'>
        <Box className='flex flex-col gap-3'>
          <Box className='flex items-center gap-2'>
            <Text className='text-sub font-bold text-default'>
              {b.supplier?.name} · {b.supplierNo}
            </Text>
            <BillPill status={b.status} />
          </Box>
          {contested ? (
            <Callout tone='danger' title='Kalon tolerancën'>
              Diferenca: <strong>{formatCents(b.match.differenceCents)}</strong>
              . Pronarët u njoftuan. Shkruaj shënimin tënd te fatura; vendimi
              (prano diferencën ose kërko notë kreditore) është i pronarëve.
            </Callout>
          ) : (
            <Callout tone='success'>
              {b.match.result === 'none'
                ? 'Nuk kishte me çfarë të krahasohej. Fatura shkon te borxhi i furnitorit.'
                : 'Përputhet brenda tolerancës. Fatura shkon te borxhi i furnitorit.'}
            </Callout>
          )}
          {b.ibanWarning && <Callout tone='warning'>{b.ibanWarning}</Callout>}
          {saved.warnings.length > 0 && (
            <Callout tone='warning' title='Kontrollo'>
              {saved.warnings.map((w) => (
                <Text key={w.code} className='text-sub'>
                  {w.message}
                </Text>
              ))}
            </Callout>
          )}
        </Box>
        <SheetFooter>
          <Button size='md' variant='default' onClick={onClose}>
            Mbyll
          </Button>
          <Button
            size='md'
            onClick={() => {
              onClose();
              void navigate(billPath(b.id));
            }}
          >
            Hap faturën
          </Button>
        </SheetFooter>
      </Sheet>
    );
  }

  const categoryOptions = [
    {
      group: 'Kosto e projektit',
      items: categories
        .filter((c) => c.kind === 'PROJECT_COST')
        .map((c) => ({ value: String(c.id), label: c.name })),
    },
    {
      group: 'Shpenzime të kompanisë',
      items: categories
        .filter((c) => c.kind === 'OVERHEAD')
        .map((c) => ({ value: String(c.id), label: c.name })),
    },
  ];

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Faturë e re e furnitorit'
      size='xl'
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      submitLabel='Ruaj dhe kontrollo'
      loading={create.isPending}
      disabled={upload.isPending}
    >
      {/* 1. The PDF: the assistant fills the fields from it. */}
      <Box component='section'>
        <SectionLabel>PDF-ja e furnitorit</SectionLabel>
        <Box className='flex flex-wrap items-center gap-3 rounded-tile border border-dashed border-line-strong p-4'>
          <IconFileUpload size={22} aria-hidden className='text-secondary' />
          <Box className='min-w-0 flex-1'>
            <Text className='text-sub font-bold text-default'>
              Faturën e furnitorit (PDF ose foto)
            </Text>
            <Text className='text-caption text-secondary'>
              {file
                ? `${file.name}${
                    reading === 'reading'
                      ? ' · asistenti po e lexon…'
                      : reading === 'done'
                        ? ' · u lexua, kontrollo fushat'
                        : reading === 'off'
                          ? ' · plotësoje me dorë'
                          : ''
                  }`
                : 'Asistenti e lexon; ti e konfirmon dhe zgjedh ku shkon. Pa PDF fatura del te Dokumentet → «Mungojnë».'}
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

      {/* 2. The bill itself: who sent it, when, how much. */}
      <Box component='section'>
        <SectionLabel>Fatura</SectionLabel>
        <Box className='flex flex-col gap-3'>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select
              label={<>Furnitori {mark('supplier')}</>}
              withAsterisk
              searchable
              placeholder='Zgjidh furnitorin'
              data={[
                { value: NEW, label: '+ Furnitor i ri' },
                ...suppliers.map((s) => ({
                  value: String(s.id),
                  label: s.nui ? `${s.name} · NUI ${s.nui}` : s.name,
                })),
              ]}
              value={supplierId}
              onChange={setSupplierId}
            />
            <TextInput
              label={<>Numri i faturës {mark('supplierNo')}</>}
              withAsterisk
              value={supplierNo}
              onChange={(e) => setSupplierNo(e.currentTarget.value)}
            />
          </SimpleGrid>
          {supplierId === NEW && (
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <TextInput
                label='Emri i furnitorit të ri'
                withAsterisk
                value={newName}
                onChange={(e) => setNewName(e.currentTarget.value)}
              />
              <TextInput
                label='NUI (opsional)'
                value={newNui}
                onChange={(e) => setNewNui(e.currentTarget.value)}
              />
            </SimpleGrid>
          )}

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <DayInput
              label={<>Data e faturës {mark('issuedOn')}</>}
              withAsterisk
              value={issuedOn}
              onChange={setIssuedOn}
            />
            <DayInput
              label='Data kur erdhi'
              clearable
              value={receivedOn}
              onChange={setReceivedOn}
            />
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <TextInput
              label={<>Pa TVSH (€) {mark('net')}</>}
              withAsterisk
              inputMode='decimal'
              value={netText}
              onChange={(e) => setNetText(e.currentTarget.value)}
              error={
                netText && netCents == null ? 'Shuma nuk lexohet' : undefined
              }
            />
            <TextInput
              label={<>TVSH (€) {mark('vat')}</>}
              inputMode='decimal'
              placeholder='0.00'
              value={vatText}
              onChange={(e) => setVatText(e.currentTarget.value)}
              error={
                vatText && vatCents == null ? 'Shuma nuk lexohet' : undefined
              }
            />
            <TextInput
              label={<>Totali (€) {mark('gross')}</>}
              inputMode='decimal'
              placeholder={
                netCents != null && vatCents != null
                  ? centsToInput(netCents + vatCents)
                  : ''
              }
              value={grossText}
              onChange={(e) => setGrossText(e.currentTarget.value)}
              error={
                grossText && grossTyped == null
                  ? 'Shuma nuk lexohet'
                  : undefined
              }
            />
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              label={<>IBAN në faturë {mark('iban')}</>}
              description='Krahasohet me llogaritë e verifikuara të furnitorit.'
              inputWrapperOrder={['label', 'input', 'description']}
              value={iban}
              onChange={(e) => setIban(e.currentTarget.value)}
            />
            <Textarea
              label={<>Përshkrimi {mark('description')}</>}
              autosize
              minRows={1}
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
            />
          </SimpleGrid>
        </Box>
      </Box>

      {/* 3. Where the cost goes: a project, the stock or the company. */}
      <Box component='section'>
        <SectionLabel>Ku shkon {mark('tag')}</SectionLabel>
        <Box className='flex flex-col gap-3'>
          <SegmentedControl
            fullWidth
            value={tag}
            onChange={(v) => setTag(v as BillTag)}
            data={[
              { value: 'PROJECT', label: 'Projekt' },
              { value: 'STOCK', label: 'Stoku' },
              { value: 'COMPANY', label: 'Kompania' },
            ]}
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            {tag === 'PROJECT' && (
              <Select
                label={<>Projekti {mark('project')}</>}
                withAsterisk
                searchable
                placeholder='Zgjidh projektin'
                data={projects.map((p) => ({
                  value: String(p.id),
                  label: `${p.title} · ${p.client.name}`,
                }))}
                value={projectId}
                onChange={setProjectId}
              />
            )}
            {tag === 'STOCK' && (
              <Select
                label='Dërgesa (opsionale)'
                description='Sasia krahasohet me atë që erdhi në Stoku.'
                inputWrapperOrder={['label', 'input', 'description']}
                searchable
                clearable
                placeholder='Pa dërgesë'
                data={shipments.map((s) => ({
                  value: String(s.id),
                  label: s.name,
                }))}
                value={shipmentId}
                onChange={setShipmentId}
              />
            )}
            <Select
              label={<>Kategoria {mark('category')}</>}
              searchable
              clearable
              placeholder='Pa kategori'
              data={categoryOptions}
              value={categoryId}
              onChange={setCategoryId}
            />
          </SimpleGrid>
        </Box>
      </Box>

      {/* 4. Optional lines: price and quantity checks need them. */}
      <Box component='section'>
        <Box className='mb-2 flex items-center justify-between'>
          <SectionLabel className=''>Rreshtat (opsionale)</SectionLabel>
          <Button
            size='compact-sm'
            variant='subtle'
            leftSection={<IconPlus size={14} />}
            onClick={() => setLines((ls) => [...ls, emptyLine()])}
          >
            Shto rresht
          </Button>
        </Box>
        <Text className='mb-2 text-caption text-secondary'>
          Me rreshta, çmimi krahasohet me faturën e mëparshme dhe sasia me
          dërgesën.
        </Text>
        {lines.map((l) => (
          <Box
            key={l.key}
            className='mb-2 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_80px_70px_110px_120px_32px]'
          >
            <TextInput
              aria-label='Përshkrimi'
              placeholder='Përshkrimi'
              className='col-span-2 sm:col-span-1'
              value={l.description}
              onChange={(e) =>
                setLine(l.key, { description: e.currentTarget.value })
              }
            />
            <TextInput
              aria-label='Sasia'
              placeholder='Sasia'
              inputMode='decimal'
              value={l.qty}
              onChange={(e) => setLine(l.key, { qty: e.currentTarget.value })}
            />
            <TextInput
              aria-label='Njësia'
              placeholder='copë'
              value={l.unit}
              onChange={(e) => setLine(l.key, { unit: e.currentTarget.value })}
            />
            <TextInput
              aria-label='Çmimi për njësi (€)'
              placeholder='Çmimi €'
              inputMode='decimal'
              value={l.unitPrice}
              onChange={(e) =>
                setLine(l.key, { unitPrice: e.currentTarget.value })
              }
            />
            <TextInput
              aria-label='Pa TVSH (€)'
              placeholder='Pa TVSH €'
              inputMode='decimal'
              value={l.net}
              onChange={(e) => setLine(l.key, { net: e.currentTarget.value })}
            />
            <ActionIcon
              variant='subtle'
              color='neutral'
              aria-label='Hiq rreshtin'
              className='self-center'
              onClick={() =>
                setLines((ls) => ls.filter((x) => x.key !== l.key))
              }
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Box>
        ))}
      </Box>

      {error && (
        <Callout tone='danger' role='alert'>
          {error}
        </Callout>
      )}
    </FormModal>
  );
};

export default NewBillModal;
