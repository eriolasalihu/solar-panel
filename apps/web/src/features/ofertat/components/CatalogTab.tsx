import {
  Anchor,
  Box,
  Button,
  FileButton,
  SegmentedControl,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconCheck, IconPlus, IconUpload } from '@tabler/icons-react';
import { useState } from 'react';
import { FormModal, LoadState, Panel, StatusPill } from '@/components/common';
import { apiFileUrl, getApiErrorMessage } from '@/utils';
import type {
  CatalogItem,
  CatalogView,
  CostSource,
  SpecInput,
} from '../api/ofertat';
import {
  useAddCost,
  useConfirmSpec,
  useOfertatCatalog,
  useOfertatRecipes,
  useSaveSpec,
  useUploadDatasheet,
} from '../queries';
import {
  CONFIRMED,
  decText,
  NO_SHEET,
  Table,
  TD,
  TR,
  UNCONFIRMED,
} from '@/features/ofertat/components';

/** The datasheet fields per kind, in the order of a datasheet. */
const PANEL_FIELDS = [
  ['pmaxW', 'Fuqia (Pmax)', 'W'],
  ['vocV', 'Voc', 'V'],
  ['vmpV', 'Vmp', 'V'],
  ['iscA', 'Isc', 'A'],
  ['impA', 'Imp', 'A'],
  ['betaVocPctC', 'Koeficienti i Voc', '%/°C'],
  ['gammaPmaxPctC', 'Koeficienti i fuqisë', '%/°C'],
] as const;
const INVERTER_FIELDS = [
  ['pacKw', 'Fuqia AC', 'kW'],
  ['vdcMaxV', 'Tensioni maksimal DC', 'V'],
  ['mpptMinV', 'Dritarja MPPT, nga', 'V'],
  ['mpptMaxV', 'Dritarja MPPT, deri', 'V'],
  ['mpptCount', 'Numri i MPPT', ''],
  ['inputsPerMppt', 'Hyrje për MPPT', ''],
  ['imaxPerMpptA', 'Rryma më e lartë për MPPT', 'A'],
] as const;

/** "Kufijtë e rojës › Katalogu" (8.8): datasheet values and cost prices. */
const CatalogTab = () => {
  const q = useOfertatCatalog();
  return (
    <LoadState
      loading={q.isPending}
      error={q.isError ? getApiErrorMessage(q.error) : null}
      empty={null}
    >
      {q.data && <Catalog view={q.data} />}
    </LoadState>
  );
};

const statusOf = (i: CatalogItem) => {
  if (i.confirmed) return CONFIRMED;
  if (!i.datasheet && i.missing.length) return NO_SHEET;
  return UNCONFIRMED;
};

const Catalog = ({ view }: { view: CatalogView }) => {
  const [open, setOpen] = useState<CatalogItem | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <Box className='flex flex-col gap-5'>
      <Panel
        title='Panele dhe invertorë'
        description='Vlerat vijnë nga fletët teknike. Pa fletë teknike ose pa një vlerë, kontrolli që e kërkon del Mungon dhe oferta kërkon miratim.'
      >
        {view.items.length === 0 ? (
          <Text className='text-sub text-secondary'>
            Stoku nuk ka ende panele ose invertorë.
          </Text>
        ) : (
          <Table
            head={[
              'Produkti',
              'Lloji',
              'Vlerat',
              'Fleta teknike',
              'Statusi',
              '',
            ]}
            minWidth={860}
          >
            {view.items.map((i) => (
              <tr key={i.productId} className={TR}>
                <td className={TD}>
                  <Text className='text-sub font-semibold'>{i.name}</Text>
                  <Text className='text-caption text-secondary'>{i.sku}</Text>
                </td>
                <td className={TD}>
                  {i.kind === 'PANEL' ? 'Panel' : 'Invertor'}
                </td>
                <td className={TD}>
                  <Text className='text-sub tabular-nums'>{i.summary}</Text>
                  {i.missing.length > 0 && (
                    <Text className='text-caption text-secondary'>
                      Mungojnë: {i.missing.join(', ')}
                    </Text>
                  )}
                </td>
                <td className={TD}>
                  {i.datasheet ? (
                    <Anchor
                      href={apiFileUrl(i.datasheet.url)}
                      target='_blank'
                      rel='noreferrer'
                      className='text-sub'
                    >
                      {i.datasheet.name}
                    </Anchor>
                  ) : (
                    <Text className='text-sub text-secondary'>
                      Pa fletë teknike
                    </Text>
                  )}
                </td>
                <td className={TD}>
                  <StatusPill look={statusOf(i)} size='sm' />
                  {i.confirmed && (
                    <Text className='mt-1 text-caption text-secondary'>
                      {i.confirmed.by}
                    </Text>
                  )}
                </td>
                <td className={`${TD} text-right`}>
                  <Button
                    size='xs'
                    variant='default'
                    onClick={() => setOpen(i)}
                  >
                    {view.can.edit ? 'Vlerat' : 'Shiko'}
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      {view.costs && (
        <Panel
          title='Çmimet e kostos'
          description='Kosto për njësi, me burim dhe datë. Një çmim i ri shton një rresht; më i riu është ai që vlen dhe bëhet kosto e produktit në Stoku.'
          action={
            view.can.edit ? (
              <Button
                variant='light'
                leftSection={<IconPlus size={16} aria-hidden />}
                onClick={() => setAdding(true)}
              >
                Shto kosto
              </Button>
            ) : undefined
          }
        >
          {view.costs.length === 0 ? (
            <Text className='text-sub text-secondary'>Ende pa kosto.</Text>
          ) : (
            <Table
              head={[
                'Artikulli',
                'Kosto për njësi',
                'Burimi',
                'Data',
                'Rreshta',
              ]}
              minWidth={720}
            >
              {view.costs.map((c) => (
                <tr key={c.id} className={TR}>
                  <td className={TD}>
                    <Text className='text-sub font-semibold'>{c.name}</Text>
                    <Text className='text-caption text-secondary'>
                      {c.sku ?? 'shërbim'}
                    </Text>
                  </td>
                  <td className={`${TD} tabular-nums`}>
                    {c.unitCostText} / {c.unit}
                  </td>
                  <td className={TD}>{view.sourceLabels[c.source]}</td>
                  <td className={`${TD} tabular-nums`}>{c.costDate}</td>
                  <td className={`${TD} tabular-nums`}>{c.rows}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}

      {open && (
        <SpecModal
          item={view.items.find((i) => i.productId === open.productId) ?? open}
          canEdit={view.can.edit}
          onClose={() => setOpen(null)}
        />
      )}
      {adding && <CostModal view={view} onClose={() => setAdding(false)} />}
    </Box>
  );
};

const valueOf = (item: CatalogItem, key: string) => {
  if (key === 'impA') return decText(item.impA);
  const v = (item.spec as unknown as Record<string, unknown>)[key];
  if (typeof v === 'number') return String(v);
  return typeof v === 'string' ? decText(v) : '';
};

/** One product's datasheet values, its datasheet PDF and "Konfirmo vlerat". */
const SpecModal = ({
  item,
  canEdit,
  onClose,
}: {
  item: CatalogItem;
  canEdit: boolean;
  onClose: () => void;
}) => {
  const fields = item.kind === 'PANEL' ? PANEL_FIELDS : INVERTER_FIELDS;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(([k]) => [k, valueOf(item, k)])),
  );
  const bifacialNow =
    (item.spec as { bifacial?: boolean | null }).bifacial ?? null;
  const [bifacial, setBifacial] = useState<string>(
    bifacialNow === null ? '' : bifacialNow ? 'po' : 'jo',
  );
  const save = useSaveSpec();
  const confirm = useConfirmSpec();
  const upload = useUploadDatasheet();

  const changes: SpecInput = {};
  for (const [k] of fields) {
    if (values[k] !== valueOf(item, k)) {
      changes[k] = values[k]!.trim() === '' ? null : values[k]!.trim();
    }
  }
  if (item.kind === 'PANEL') {
    const now = bifacial === '' ? null : bifacial === 'po';
    if (now !== bifacialNow) changes.bifacial = now;
  }
  const dirty = Object.keys(changes).length > 0;

  return (
    <FormModal
      opened
      onClose={onClose}
      title={item.name}
      submitLabel='Ruaj vlerat'
      disabled={!canEdit || !dirty}
      loading={save.isPending}
      summary={
        item.confirmed
          ? `Konfirmuar nga ${item.confirmed.by}. Një ndryshim e heq konfirmimin.`
          : 'Vlerat përdoren në oferta pasi t’i konfirmojë inxhinieri kryesor.'
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) save.mutate({ productId: item.productId, input: changes });
      }}
    >
      <Box className='grid gap-4 sm:grid-cols-2'>
        {fields.map(([k, label, unit]) => (
          <TextInput
            key={k}
            label={label}
            inputMode='decimal'
            value={values[k] ?? ''}
            disabled={!canEdit}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setValues((prev) => ({ ...prev, [k]: v }));
            }}
            rightSection={
              unit ? (
                <Text className='text-caption text-secondary'>{unit}</Text>
              ) : undefined
            }
            rightSectionWidth={unit ? 56 : undefined}
          />
        ))}
        {item.kind === 'PANEL' && (
          <Box>
            <Text className='mb-1 text-sub font-medium'>Bifacial</Text>
            <SegmentedControl
              value={bifacial}
              disabled={!canEdit}
              onChange={setBifacial}
              data={[
                { value: 'po', label: 'Po' },
                { value: 'jo', label: 'Jo' },
                { value: '', label: 'E panjohur' },
              ]}
            />
          </Box>
        )}
      </Box>

      <Box className='flex flex-wrap items-center gap-3 rounded-tile bg-surface-muted px-4 py-3'>
        <Box className='min-w-0 flex-1'>
          <Text className='text-sub font-semibold'>Fleta teknike</Text>
          {item.datasheet ? (
            <Anchor
              href={apiFileUrl(item.datasheet.url)}
              target='_blank'
              rel='noreferrer'
              className='text-sub'
            >
              {item.datasheet.name}
            </Anchor>
          ) : (
            <Text className='text-sub text-secondary'>Pa fletë teknike</Text>
          )}
        </Box>
        {canEdit && (
          <FileButton
            accept='application/pdf,image/jpeg,image/png,image/webp'
            onChange={(file) =>
              file && upload.mutate({ productId: item.productId, file })
            }
          >
            {(props) => (
              <Button
                {...props}
                variant='default'
                loading={upload.isPending}
                leftSection={<IconUpload size={16} aria-hidden />}
              >
                {item.datasheet ? 'Ngarko tjetër' : 'Ngarko PDF-në'}
              </Button>
            )}
          </FileButton>
        )}
      </Box>

      {canEdit && (
        <Box className='flex flex-wrap items-center gap-3'>
          <Button
            color='success'
            leftSection={<IconCheck size={16} aria-hidden />}
            disabled={dirty || item.missing.length > 0 || !!item.confirmed}
            loading={confirm.isPending}
            onClick={() => confirm.mutate(item.productId)}
          >
            Konfirmo vlerat
          </Button>
          <Text className='text-caption text-secondary'>
            {item.confirmed
              ? 'Vlerat janë të konfirmuara.'
              : dirty
                ? 'Ruaji vlerat para se t’i konfirmosh.'
                : item.missing.length
                  ? `Mungojnë: ${item.missing.join(', ')}.`
                  : 'Kontrolloji me fletën teknike, pastaj konfirmo.'}
          </Text>
        </Box>
      )}
    </FormModal>
  );
};

const today = () => new Date().toISOString().slice(0, 10);

/** "Shto kosto": a dated unit cost for a product or a service. */
const CostModal = ({
  view,
  onClose,
}: {
  view: CatalogView;
  onClose: () => void;
}) => {
  const recipes = useOfertatRecipes();
  const add = useAddCost();
  const [kind, setKind] = useState<'product' | 'service'>('product');
  const [productId, setProductId] = useState<string | null>(null);
  const [serviceKey, setServiceKey] = useState('');
  const [label, setLabel] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [unit, setUnit] = useState('copë');
  const [source, setSource] = useState<CostSource>('SUPPLIER_QUOTE');
  const [costDate, setCostDate] = useState(today());
  const [note, setNote] = useState('');

  const products = recipes.data?.options.products ?? [];
  const services = recipes.data?.options.services ?? [];
  const ok =
    unitCost.trim() !== '' &&
    /^\d{4}-\d{2}-\d{2}$/.test(costDate) &&
    (kind === 'product' ? productId !== null : serviceKey.trim() !== '');

  return (
    <FormModal
      opened
      onClose={onClose}
      title='Shto kosto'
      submitLabel='Shto koston'
      disabled={!ok}
      loading={add.isPending}
      summary='Rreshti nuk ndryshohet më pas: një çmim i ri shtohet si rresht i ri.'
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        add.mutate(
          {
            productId: kind === 'product' ? Number(productId) : null,
            serviceKey: kind === 'service' ? serviceKey.trim() : null,
            label: kind === 'service' ? label.trim() || null : null,
            unitCost: unitCost.trim(),
            unit: unit.trim() || undefined,
            source,
            costDate,
            note: note.trim() || null,
          },
          { onSuccess: onClose },
        );
      }}
    >
      <SegmentedControl
        value={kind}
        onChange={(v) => setKind(v as 'product' | 'service')}
        data={[
          { value: 'product', label: 'Produkt nga Stoku' },
          { value: 'service', label: 'Shërbim' },
        ]}
      />
      {kind === 'product' ? (
        <Select
          label='Produkti'
          searchable
          data={products.map((p) => ({
            value: String(p.id),
            label: `${p.name} · ${p.sku}`,
          }))}
          value={productId}
          onChange={setProductId}
          nothingFoundMessage='Asnjë produkt'
        />
      ) : (
        <Box className='grid gap-4 sm:grid-cols-2'>
          <Select
            label='Shërbimi'
            description='Zgjidh një ose shkruaj një kod të ri'
            searchable
            data={services.map((s) => ({ value: s.key, label: s.label }))}
            value={
              services.some((s) => s.key === serviceKey) ? serviceKey : null
            }
            onChange={(v) => {
              setServiceKey(v ?? '');
              const s = services.find((x) => x.key === v);
              if (s) {
                setLabel(s.label);
                setUnit(s.unit);
              }
            }}
          />
          <TextInput
            label='Kodi i shërbimit'
            placeholder='montim_kulm'
            value={serviceKey}
            onChange={(e) => setServiceKey(e.currentTarget.value.toLowerCase())}
          />
          <TextInput
            label='Emri'
            value={label}
            onChange={(e) => setLabel(e.currentTarget.value)}
          />
        </Box>
      )}
      <Box className='grid gap-4 sm:grid-cols-3'>
        <TextInput
          label='Kosto për njësi (€)'
          inputMode='decimal'
          value={unitCost}
          onChange={(e) => setUnitCost(e.currentTarget.value)}
        />
        <TextInput
          label='Njësia'
          value={unit}
          onChange={(e) => setUnit(e.currentTarget.value)}
        />
        <TextInput
          label='Data e kostos'
          type='date'
          value={costDate}
          onChange={(e) => setCostDate(e.currentTarget.value)}
        />
      </Box>
      <Select
        label='Burimi'
        data={(Object.keys(view.sourceLabels) as CostSource[]).map((s) => ({
          value: s,
          label: view.sourceLabels[s],
        }))}
        value={source}
        allowDeselect={false}
        onChange={(v) => v && setSource(v as CostSource)}
      />
      <TextInput
        label='Shënim'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default CatalogTab;
