import { Anchor, Box, Button, Select, Text, Textarea } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconTrash,
} from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Callout,
  DayInput,
  DpPageHeader,
  LoadState,
  Panel,
} from '@/components/common';
import { STOCK_UNIT_LABELS } from '@/config/stock';
import { formatQuantity } from '@/utils';
import {
  ChoiceCard,
  PackingModal,
  Stepper,
} from '@/features/transporti/components';
import type { TransportCatalog } from '../api/transporti';
import {
  useAskTransport,
  useTransportCatalog,
  useTransportiMe,
} from '../queries';
import { projectTransportPath } from '../routes';
import {
  checkRequest,
  formatEuro,
  formatWeight,
  loadOf,
  piecesOf,
  proposeVehicle,
  rankVehicles,
  workingDaysBefore,
  type Unloading,
} from '../shared/transporti-load';
import { dayTitle, daysSince, UNLOADING } from '../text';

type Product = TransportCatalog['products'][number];

interface Draft {
  productId: number;
  /** Pallets when the packing is known, pieces otherwise. */
  count: number;
}

const UNLOADING_CHOICES: { key: Unloading; title: string; note: string }[] = [
  {
    key: 'VINC',
    title: 'Vinç për kulm në objekt',
    note: 'Paletat ngrihen drejt në kulm.',
  },
  {
    key: 'PIRUN',
    title: 'Pirun në objekt',
    note: 'Manitou ose pirun i objektit.',
  },
  {
    key: 'KAMION_ME_VINC',
    title: 'S’ka pajisje',
    note: 'Duhet kamion me vinç. Kushton më shumë.',
  },
  { key: 'DORE', title: 'Me dorë', note: 'Vetëm për ngarkesë të vogël.' },
];

type Check = { tone: 'ok' | 'warn' | 'bad' | 'info'; text: string };

const CHECK_ICON = {
  ok: (
    <IconCircleCheck
      size={16}
      className='mt-0.5 shrink-0 text-success-fg'
      aria-hidden
    />
  ),
  warn: (
    <IconAlertTriangle
      size={16}
      className='mt-0.5 shrink-0 text-warning-fg'
      aria-hidden
    />
  ),
  bad: (
    <IconAlertTriangle
      size={16}
      className='mt-0.5 shrink-0 text-danger-fg'
      aria-hidden
    />
  ),
  info: (
    <IconInfoCircle
      size={16}
      className='mt-0.5 shrink-0 text-secondary'
      aria-hidden
    />
  ),
};

/** One numbered question of the board: «1 Çka duhet?». */
const Step = ({
  nr,
  title,
  note,
  children,
}: {
  nr: number;
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <Box
    component='section'
    className='flex gap-3 border-t border-line pt-4 first:border-0 first:pt-0'
  >
    <Box className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-on-navy'>
      {nr}
    </Box>
    <Box className='min-w-0 flex-1'>
      <Text component='h2' className='text-base font-bold text-default'>
        {title}
      </Text>
      {note && <Text className='mb-3 text-sm text-secondary'>{note}</Text>}
      {children}
    </Box>
  </Box>
);

/**
 * «Kërko transport» (the Kerkesa board): four answers (what, from where,
 * when, how it comes off the truck); the app counts pieces, tons and
 * vehicles, checks it against the project and the phase, and sends it to
 * Besi.
 */
const RequestPage = () => {
  const projectId = Number(useParams().projectId);
  const navigate = useNavigate();
  const { on, me } = useTransportiMe();
  const valid = Number.isInteger(projectId) && projectId > 0;
  const catalog = useTransportCatalog(projectId, valid && on);
  const ask = useAskTransport(projectId);
  const data = catalog.data;

  const [lines, setLines] = useState<Draft[]>([]);
  const [source, setSource] = useState<'DEPO' | 'DOGANA' | 'FURNITOR'>('DEPO');
  const [supplierId, setSupplierId] = useState<string | null>(null);
  // Stoku → Doganor «Zhdogano dhe dërgo» opens this page with ?dogana=ZHD-…
  const [params] = useSearchParams();
  const fromCustoms = params.get('dogana');
  const [fromId, setFromId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<number | null>(null);
  const [phaseId, setPhaseId] = useState<number | null>(null);
  const [neededBy, setNeededBy] = useState<string | null>(null);
  const [unloading, setUnloading] = useState<Unloading | null>(null);
  const [receiverId, setReceiverId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [clientKey] = useState(() => crypto.randomUUID());
  const [packingFor, setPackingFor] = useState<number | null>(null);
  const [started, setStarted] = useState(false);

  // First answers from what the project still has to get.
  useEffect(() => {
    if (!data || started) return;
    setStarted(true);
    setLines(
      data.products
        .filter((p) => (p.stillNeeded ?? 0) > 0 && p.free > 0)
        .slice(0, 1)
        .map((p) => {
          const left = Math.min(p.stillNeeded ?? 0, p.free);
          const per = p.packing.piecesPerPallet;
          return {
            productId: p.id,
            count: per ? Math.max(1, Math.floor(left / per)) : left,
          };
        }),
    );
    setFromId(data.warehouses[0] ? String(data.warehouses[0].id) : null);
    setUnloading(data.site?.unloading ?? null);
    setReceiverId(data.site ? String(data.site.receiver.id) : null);
    const asked = fromCustoms
      ? data.releases.find((r) => r.number === fromCustoms)
      : undefined;
    if (asked) {
      setSource('DOGANA');
      setReleaseId(asked.id);
    }
    const phase = data.phases.find((p) => p.proposedDates.length > 0);
    if (phase) {
      setPhaseId(phase.id);
      setNeededBy(phase.proposedDates[0] ?? null);
    }
  }, [data, started, fromCustoms]);

  const product = (id: number) => data?.products.find((p) => p.id === id);
  const release = data?.releases.find((r) => r.id === releaseId) ?? null;
  const phase = data?.phases.find((p) => p.id === phaseId) ?? null;

  const resolved = useMemo(() => {
    if (source === 'DOGANA') {
      if (!release) return [];
      const p = release.product;
      return [
        {
          product: {
            ...p,
            free: release.quantity,
            stillNeeded: null,
            inProject: true,
            onSite: 0,
            perDay: null,
          },
          productName: p.name,
          pallets: null,
          quantity: release.quantity,
          packing: p.packing,
          stillNeeded: null,
          free: release.quantity,
        },
      ];
    }
    return lines
      .map((l) => {
        const p = data?.products.find((x) => x.id === l.productId);
        if (!p) return null;
        const known = p.packing.piecesPerPallet !== null;
        return {
          product: p,
          productName: p.name,
          pallets: known ? l.count : null,
          quantity: known ? (piecesOf(l.count, p.packing) ?? 0) : l.count,
          packing: p.packing,
          stillNeeded: p.stillNeeded,
          free: p.free,
          onSite: p.onSite,
          perDay: p.perDay,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [source, release, lines, data]);

  const load = loadOf(resolved);
  const access = data?.site?.truckAccess ?? null;
  const ranked = data?.vehicles.length
    ? rankVehicles(load, data.vehicles, access, unloading)
    : [];
  const pick = ranked.find((r) => r.fit === 'PROPOZIM');
  const fallback = proposeVehicle(load, access, unloading);
  const vehicleWords = pick
    ? pick.vehicle.name
    : `${fallback.count > 1 ? `${fallback.count} × ` : ''}${fallback.label}${fallback.crane ? ' me vinç' : ''}`;
  const vehicleCount = pick ? 1 : fallback.count;
  const price = pick?.vehicle.priceCents ?? null;
  const pieces = resolved.reduce((n, r) => n + r.quantity, 0);
  const panelsLeft = resolved[0]?.product;

  const warnings =
    neededBy && data && source === 'DEPO'
      ? checkRequest({
          lines: resolved,
          neededBy,
          today: data.today,
          site: data.site
            ? { maxPalletsOnSite: data.site.maxPalletsOnSite ?? null }
            : null,
          palletsOnSite: data.palletsOnSite,
          permitWarning: data.permitWarning,
        })
      : [];

  const checks: Check[] = [];
  if (data && !data.site) {
    checks.push({
      tone: 'bad',
      text: 'Plotësoni një herë «Objekti: si pranohet materiali»: pa të asnjë kamion nuk niset.',
    });
  }
  if (source === 'DEPO' && resolved.length) {
    const more = warnings.filter((w) => w.key === 'MORE_THAN_NEEDED');
    if (more.length) {
      more.forEach((w) => checks.push({ tone: 'warn', text: w.text }));
    } else {
      checks.push({
        tone: 'ok',
        text: 'Brenda sasisë që i ka mbetur projektit.',
      });
    }
  }
  warnings
    .filter((w) => w.key !== 'MORE_THAN_NEEDED' && w.key !== 'NO_SITE')
    .forEach((w) =>
      checks.push({ tone: w.blocks ? 'bad' : 'warn', text: w.text }),
    );
  const runsOut = phase?.runsOut ?? null;
  if (phase && runsOut && neededBy) {
    const what = phase.runsOutProduct
      ? `pa ${phase.runsOutProduct.toLowerCase()}`
      : 'pa material';
    if (neededBy <= workingDaysBefore(runsOut, 2)) {
      checks.push({
        tone: 'ok',
        text: 'Arrin dy ditë pune para se faza të mbetet pa material.',
      });
    } else if (neededBy <= runsOut) {
      checks.push({
        tone: 'warn',
        text: `Arrin ditën kur faza ${phase.nr} mbetet ${what}. Çdo vonesë e ndal punën.`,
      });
    } else {
      checks.push({
        tone: 'bad',
        text: `Arrin pasi faza ${phase.nr} mbetet ${what} (${dayTitle(runsOut)}). Puna ndalet.`,
      });
    }
  }
  if (unloading === 'VINC') {
    checks.push({
      tone: 'ok',
      text: 'Vinçi i objektit i ngre paletat drejt në kulm. Vendosen sipas planit të statikës.',
    });
  }
  if (unloading === 'KAMION_ME_VINC') {
    checks.push({
      tone: 'warn',
      text: 'Pa pajisje në objekt duhet kamion me vinç (kushton më shumë), ose një ditë tjetër kur objekti ka pirun ose vinç.',
    });
  }
  // Rule 6: a full load for one project goes straight from customs.
  const fullLoad = load.pallets >= 20 || load.kg >= 20_000;
  const customsForLoad =
    source === 'DEPO' && fullLoad
      ? data?.releases.find((x) =>
          resolved.some((r) => r.product.id === x.product.id),
        )
      : undefined;
  if (customsForLoad) {
    checks.push({
      tone: 'info',
      text: `Ngarkesë e plotë (${load.pallets} paleta): propozohet direkt nga dogana me ${customsForLoad.number}, pa kaluar në depo.`,
    });
  }
  if (source === 'FURNITOR') {
    checks.push({
      tone: 'info',
      text: 'Nga furnitori drejt në objekt: asgjë nuk rezervohet në depo.',
    });
  }
  if (vehicleCount > 1 || load.kg > 24_000) {
    checks.push({
      tone: 'warn',
      text: 'Pesha e kalon një rimorkio (24 t). Duhen dy automjete, ose ndaje në dy ditë.',
    });
  }
  if (source !== 'DEPO' && data?.permitWarning) {
    checks.push({ tone: 'warn', text: data.permitWarning });
  }
  if (source === 'DOGANA') {
    checks.push({
      tone: 'info',
      text: 'Nga dogana: transporti pret zhdoganimin. Shtohet hapi “Zhdogano dhe dërgo”.',
    });
  }

  const blocked = warnings.some((w) => w.blocks) || !data?.site;
  const canSend =
    !!data &&
    !!neededBy &&
    neededBy >= data.today &&
    !!receiverId &&
    !blocked &&
    (source !== 'FURNITOR' || !!supplierId) &&
    (source === 'DOGANA'
      ? !!release
      : resolved.length > 0 && resolved.every((r) => r.quantity > 0));

  const send = () => {
    if (!canSend || !neededBy) return;
    ask.mutate(
      source === 'DOGANA'
        ? {
            kind: 'DIREKT_NGA_DOGANA',
            customsReleaseId: release!.id,
            phaseId,
            lines: [],
            fromWarehouseId: null,
            neededBy,
            unloading: unloading ?? undefined,
            receiverId: Number(receiverId),
            note: note.trim() || null,
            clientKey,
          }
        : {
            kind: 'DOREZIM_NE_OBJEKT',
            phaseId,
            lines: resolved.map((r) => ({
              productId: r.product.id,
              pallets: r.pallets,
              quantity: r.quantity,
            })),
            fromWarehouseId:
              source === 'DEPO' && fromId ? Number(fromId) : null,
            fromSupplierId:
              source === 'FURNITOR' && supplierId ? Number(supplierId) : null,
            neededBy,
            unloading: unloading ?? undefined,
            receiverId: Number(receiverId),
            note: note.trim() || null,
            clientKey,
          },
      { onSuccess: () => void navigate(projectTransportPath(projectId)) },
    );
  };

  const chosen = new Set(lines.map((l) => l.productId));
  const addable = (data?.products ?? [])
    .filter((p) => !chosen.has(p.id))
    .map((p) => ({
      value: String(p.id),
      label: `${p.name}${p.inProject ? ' · në listën e projektit' : ''}`,
    }));
  const packingProduct = packingFor !== null ? product(packingFor) : undefined;
  const palletsLeft = (p: Product) =>
    p.packing.piecesPerPallet && p.stillNeeded !== null
      ? `${Math.ceil(Math.max(0, p.stillNeeded) / p.packing.piecesPerPallet)} paleta`
      : p.stillNeeded !== null
        ? formatQuantity(Math.max(0, p.stillNeeded), p.unit)
        : null;
  const freeWords = (p: Product) =>
    p.packing.piecesPerPallet
      ? `${Math.floor(p.free / p.packing.piecesPerPallet)} të lira`
      : `${formatQuantity(p.free, p.unit)} të lira`;

  return (
    <Box className='flex flex-col gap-5'>
      <LoadState
        loading={catalog.isLoading}
        error={
          !on && !catalog.isLoading
            ? 'Transporti nuk është aktiv.'
            : catalog.isError
              ? 'Projekti nuk u gjet.'
              : null
        }
        empty={null}
      >
        {data && (
          <>
            <DpPageHeader
              eyebrow={
                <>
                  <Anchor
                    component={Link}
                    to='/projects'
                    className='text-secondary'
                  >
                    Projektet
                  </Anchor>
                  {' · '}
                  <Anchor
                    component={Link}
                    to={`/projects/${projectId}`}
                    className='text-secondary'
                  >
                    {data.project.title}
                  </Anchor>
                  {' · '}
                  <Anchor
                    component={Link}
                    to={projectTransportPath(projectId)}
                    className='text-secondary'
                  >
                    Transporti
                  </Anchor>
                </>
              }
              title='Kërko transport'
              description='Një minutë: çka, nga ku, kur dhe si shkarkohet'
              action={
                <Button
                  size='md'
                  disabled={!canSend}
                  loading={ask.isPending}
                  onClick={send}
                >
                  Dërgo kërkesën te Besi
                </Button>
              }
            />

            <Box className='grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]'>
              <Panel
                title='Kërkesa'
                description='Katër përgjigje. Pjesën tjetër e numëron aplikacioni.'
              >
                <Box className='flex flex-col gap-5'>
                  <Step
                    nr={1}
                    title='Çka duhet?'
                    note={
                      source === 'DOGANA'
                        ? 'Malli i zhdoganimit të zgjedhur më poshtë.'
                        : panelsLeft
                          ? `Nga lista e materialit të projektit. Projektit i kanë mbetur ${palletsLeft(panelsLeft) ?? '—'} për t’u dërguar; në depo ka ${freeWords(panelsLeft)}.`
                          : 'Nga lista e materialit të projektit.'
                    }
                  >
                    {source === 'DOGANA' ? (
                      release ? (
                        <Text className='text-sm text-default'>
                          {release.product.name} ·{' '}
                          {formatQuantity(
                            release.quantity,
                            release.product.unit,
                          )}
                        </Text>
                      ) : (
                        <Text className='text-sm text-secondary'>
                          Zgjidhni zhdoganimin te hapi 2.
                        </Text>
                      )
                    ) : (
                      <Box className='flex flex-col gap-3'>
                        {resolved.map((r, index) => {
                          const known = r.packing.piecesPerPallet !== null;
                          return (
                            <Box
                              key={r.product.id}
                              className='flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center'
                            >
                              <Stepper
                                label={r.product.name}
                                unit={
                                  known
                                    ? 'paleta'
                                    : STOCK_UNIT_LABELS[r.product.unit]
                                }
                                min={1}
                                value={lines[index]?.count ?? 0}
                                onChange={(n) =>
                                  setLines((all) =>
                                    all.map((l, i) =>
                                      i === index ? { ...l, count: n } : l,
                                    ),
                                  )
                                }
                              />
                              <Box className='min-w-0 flex-1'>
                                <Text className='text-sm font-semibold text-default'>
                                  {r.product.name}
                                </Text>
                                <Text className='text-xs text-secondary'>
                                  {known
                                    ? `${formatQuantity(r.quantity, r.product.unit)} · ${r.packing.piecesPerPallet} për paletë`
                                    : 'Paketimi nuk dihet: kërkohet në copë.'}
                                  {` · ${freeWords(r.product)} në depo`}
                                </Text>
                                {!known && me.can.editPacking && (
                                  <Anchor
                                    component='button'
                                    type='button'
                                    size='xs'
                                    onClick={() => setPackingFor(r.product.id)}
                                  >
                                    Shto paketimin (copë në paletë, pesha)
                                  </Anchor>
                                )}
                              </Box>
                              <Button
                                variant='subtle'
                                color='neutral'
                                size='compact-sm'
                                aria-label={`Hiq ${r.product.name}`}
                                onClick={() =>
                                  setLines((all) =>
                                    all.filter((_, i) => i !== index),
                                  )
                                }
                              >
                                <IconTrash size={16} aria-hidden />
                              </Button>
                            </Box>
                          );
                        })}
                        <Select
                          placeholder='Shto material…'
                          data={addable}
                          value={null}
                          searchable
                          onChange={(v) => {
                            if (!v) return;
                            setLines((all) => [
                              ...all,
                              { productId: Number(v), count: 1 },
                            ]);
                          }}
                          nothingFoundMessage='Asnjë produkt'
                        />
                      </Box>
                    )}
                  </Step>

                  <Step
                    nr={2}
                    title='Nga ku?'
                    note='Nga depoja, drejt nga dogana, ose drejt nga një furnitor.'
                  >
                    <Box className='grid gap-2 sm:grid-cols-3'>
                      <ChoiceCard
                        selected={source === 'DEPO'}
                        onClick={() => setSource('DEPO')}
                        title={
                          data.warehouses.find((w) => String(w.id) === fromId)
                            ?.name ?? 'Depo kryesore'
                        }
                        note='Materiali rezervohet sot në depo.'
                      />
                      <ChoiceCard
                        selected={source === 'DOGANA'}
                        onClick={() => setSource('DOGANA')}
                        disabled={data.releases.length === 0}
                        title='Dogana, direkt'
                        note={
                          customsForLoad
                            ? `Propozim: ngarkesë e plotë, ${customsForLoad.number}`
                            : data.releases.length
                              ? `${data.releases.length} zhdoganime për këtë projekt`
                              : 'Asnjë zhdoganim i hapur për këtë projekt'
                        }
                      />
                      <ChoiceCard
                        selected={source === 'FURNITOR'}
                        onClick={() => setSource('FURNITOR')}
                        disabled={data.suppliers.length === 0}
                        title='Furnitori, direkt'
                        note='Nga furnitori në objekt, pa depo.'
                      />
                    </Box>
                    {source === 'FURNITOR' && (
                      <Select
                        className='mt-2'
                        label='Furnitori'
                        placeholder='Zgjidhni furnitorin'
                        data={data.suppliers.map((x) => ({
                          value: String(x.id),
                          label: x.name,
                        }))}
                        value={supplierId}
                        onChange={setSupplierId}
                        searchable
                      />
                    )}
                    {source === 'DEPO' && data.warehouses.length > 1 && (
                      <Select
                        className='mt-2'
                        label='Depoja'
                        data={data.warehouses.map((w) => ({
                          value: String(w.id),
                          label: w.name,
                        }))}
                        value={fromId}
                        onChange={setFromId}
                      />
                    )}
                    {source === 'DOGANA' && (
                      <Box className='mt-2 flex flex-col gap-2'>
                        {data.releases.map((r) => (
                          <ChoiceCard
                            key={r.id}
                            selected={releaseId === r.id}
                            onClick={() => setReleaseId(r.id)}
                            title={`${r.number} · ${r.product.name}`}
                            note={`${formatQuantity(r.quantity, r.product.unit)} · hapi ${r.step} i zhdoganimit · ${daysSince(r.waitingSince, data.today)} ditë në doganë`}
                          />
                        ))}
                      </Box>
                    )}
                  </Step>

                  <Step
                    nr={3}
                    title='Kur duhet në objekt?'
                    note={
                      phase?.runsOut
                        ? phase.runsOut <= data.today
                          ? `Faza ${phase.nr} ${phase.title} është ${phase.runsOutProduct ? `pa ${phase.runsOutProduct.toLowerCase()}` : 'pa material'}. Aplikacioni propozon ditën e parë të punës.`
                          : `Faza ${phase.nr} ${phase.title} mbetet ${phase.runsOutProduct ? `pa ${phase.runsOutProduct.toLowerCase()}` : 'pa material'} ${dayTitle(phase.runsOut)}. Aplikacioni propozon dy ditë pune para.`
                        : phase?.planStart
                          ? `Faza ${phase.nr} ${phase.title} fillon ${dayTitle(phase.planStart.slice(0, 10))}.`
                          : 'Zgjidhni fazën e Terrenit që e pret materialin, ose një ditë.'
                    }
                  >
                    {data.phases.length > 0 && (
                      <Select
                        className='mb-2'
                        label='Faza'
                        data={data.phases.map((p) => ({
                          value: String(p.id),
                          label: `${p.nr} ${p.shortTitle || p.title}`,
                        }))}
                        value={phaseId ? String(phaseId) : null}
                        clearable
                        onChange={(v) => {
                          const next =
                            data.phases.find((p) => String(p.id) === v) ?? null;
                          setPhaseId(next?.id ?? null);
                          if (next?.proposedDates[0]) {
                            setNeededBy(next.proposedDates[0]);
                          }
                        }}
                      />
                    )}
                    <Box className='grid gap-2 sm:grid-cols-2'>
                      {(phase?.proposedDates ?? []).map((d, i) => (
                        <ChoiceCard
                          key={d}
                          selected={neededBy === d}
                          onClick={() => setNeededBy(d)}
                          title={dayTitle(d)}
                          note={
                            i === 0 && (phase?.proposedDates.length ?? 0) > 1
                              ? 'Dy ditë pune para se të mbarojë'
                              : phase?.runsOut && d === phase.runsOut
                                ? 'Dita kur mbetet pa material'
                                : 'Sa më shpejt'
                          }
                        />
                      ))}
                    </Box>
                    <DayInput
                      className='mt-2'
                      label='Ose një ditë tjetër'
                      value={neededBy}
                      onChange={setNeededBy}
                      minDate={data.today}
                    />
                  </Step>

                  <Step
                    nr={4}
                    title='Si shkarkohet?'
                    note={`Pranuesi: ${data.site?.receiver.fullName ?? 'raportuesi i terrenit'} te ${data.project.title}.`}
                  >
                    <Box className='grid gap-2 sm:grid-cols-2'>
                      {UNLOADING_CHOICES.map((c) => (
                        <ChoiceCard
                          key={c.key}
                          selected={unloading === c.key}
                          onClick={() => setUnloading(c.key)}
                          title={c.title}
                          note={c.note}
                        />
                      ))}
                    </Box>
                    <Box className='mt-3 grid gap-3 sm:grid-cols-2'>
                      <Select
                        label='Pranuesi në objekt'
                        data={data.users.map((u) => ({
                          value: String(u.id),
                          label: u.fullName,
                        }))}
                        value={receiverId}
                        onChange={setReceiverId}
                        searchable
                        required
                      />
                      <Textarea
                        label='Shënim për Besin'
                        value={note}
                        onChange={(e) => setNote(e.currentTarget.value)}
                        autosize
                        minRows={1}
                      />
                    </Box>
                  </Step>
                </Box>
              </Panel>

              <Box className='flex flex-col gap-4 lg:sticky lg:top-4'>
                <Box className='rounded-2xl bg-navy p-5 text-on-navy'>
                  <Text className='text-xs font-semibold uppercase tracking-wider text-navy-muted'>
                    Ngarkesa
                  </Text>
                  <Text className='mt-1 text-2xl font-bold text-on-navy'>
                    {load.pallets
                      ? `${load.pallets} paleta · ${formatWeight(load.kg)}`
                      : formatWeight(load.kg) || '—'}
                  </Text>
                  <Text className='text-sm text-navy-muted'>
                    Propozimi: {vehicleWords}
                    {unloading
                      ? ` · ${UNLOADING[unloading].toLowerCase()}`
                      : ''}
                  </Text>
                  <Box
                    className={`mt-4 grid gap-2 ${me.can.seeCost ? 'grid-cols-3' : 'grid-cols-2'}`}
                  >
                    <Box className='rounded-xl bg-white/10 p-2'>
                      <Text className='text-lg font-bold text-on-navy'>
                        {pieces.toLocaleString('de-DE')}
                      </Text>
                      <Text className='text-xs text-navy-muted'>copë</Text>
                    </Box>
                    <Box className='rounded-xl bg-white/10 p-2'>
                      <Text className='text-lg font-bold text-on-navy'>
                        {vehicleCount}
                      </Text>
                      <Text className='text-xs text-navy-muted'>
                        {vehicleCount === 1 ? 'automjet' : 'automjete'}
                      </Text>
                    </Box>
                    {me.can.seeCost && (
                      <Box className='rounded-xl bg-white/10 p-2'>
                        <Text className='text-lg font-bold text-on-navy'>
                          {price !== null
                            ? formatEuro(price * vehicleCount)
                            : '—'}
                        </Text>
                        <Text className='text-xs text-navy-muted'>
                          çmimi i zakonshëm
                        </Text>
                      </Box>
                    )}
                  </Box>
                  {load.incomplete && (
                    <Text className='mt-2 text-xs text-navy-muted'>
                      Të paktën: një produkt s’ka paketim.
                    </Text>
                  )}
                </Box>

                <Panel title='Kontrollet' compact>
                  {checks.length ? (
                    <Box component='ul' className='flex flex-col gap-2'>
                      {checks.map((c) => (
                        <Box
                          component='li'
                          key={c.text}
                          className='flex gap-2 text-sm text-default'
                        >
                          {CHECK_ICON[c.tone]}
                          <span>{c.text}</span>
                        </Box>
                      ))}
                    </Box>
                  ) : (
                    <Text className='text-sm text-secondary'>
                      Plotësoni katër përgjigjet.
                    </Text>
                  )}
                </Panel>

                <Panel title='Çka ndodh pastaj' compact>
                  <Box
                    component='ol'
                    className='flex list-decimal flex-col gap-1 pl-5 text-sm text-default'
                  >
                    <li>Besi cakton automjetin dhe orën</li>
                    <li>
                      Ti dhe pranuesi merrni orën; pranuesi thotë “Gati për
                      pranim” një ditë para
                    </li>
                    <li>
                      Në objekt pranimi bëhet në telefon, me numërim dhe foto
                    </li>
                  </Box>
                </Panel>
                {!data.site && (
                  <Callout tone='warning'>
                    Te projekti → Transporti, plotësoni «Objekti: si pranohet
                    materiali».
                  </Callout>
                )}
              </Box>
            </Box>
            {packingProduct && (
              <PackingModal
                product={packingProduct}
                opened
                onClose={() => setPackingFor(null)}
              />
            )}
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default RequestPage;
