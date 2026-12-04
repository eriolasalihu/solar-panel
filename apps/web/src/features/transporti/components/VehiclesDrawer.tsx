import {
  Badge,
  Box,
  Button,
  Checkbox,
  Drawer,
  NumberInput,
  Select,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { LoadState } from '@/components/common';
import type { RoutePrice, VehicleInput, VehicleRow } from '../api/transporti';
import {
  useCarriers,
  useSaveVehicle,
  useTransportiMe,
  useTransportProjects,
  useVehicles,
} from '../queries';
import {
  formatEuro,
  formatWeight,
  type TruckAccess,
} from '../shared/transporti-load';
import { eurosToCents, VEHICLE_SIZE } from '../text';

const EMPTY: VehicleInput = {
  name: '',
  carrier: null,
  size: 'KAMION',
  maxKg: 10_000,
  palletPlaces: 8,
  hasCrane: false,
  priceCents: null,
  ratePerKmCents: null,
  carrierSupplierId: null,
  note: null,
  active: true,
};

/** The carrier picker: ACE's own, a Furnitor of type transport, or typed. */
const OWN = 'ACE';
const TYPED = 'TYPED';

const toInput = (v: VehicleRow): VehicleInput => ({
  name: v.name,
  carrier: v.carrier,
  size: v.size,
  maxKg: v.maxKg,
  palletPlaces: v.palletPlaces,
  hasCrane: v.hasCrane,
  priceCents: v.priceCents,
  ratePerKmCents: v.ratePerKmCents ?? null,
  carrierSupplierId: v.carrierSupplierId ?? null,
  note: v.note,
  active: v.active,
  routePrices: v.routePrices ?? [],
});

/**
 * §9 / §12 "the usual price of each route": this vehicle to one site.
 * It wins over the km rate and the usual price when the trip is planned.
 */
const RoutePrices = ({
  routes,
  onChange,
}: {
  routes: (RoutePrice & { text: string })[];
  onChange: (next: (RoutePrice & { text: string })[]) => void;
}) => {
  const [q, setQ] = useState('');
  const projects = useTransportProjects(q, true);
  const taken = new Set(routes.map((r) => r.projectId));
  return (
    <Box className='flex flex-col gap-2'>
      <Text className='text-sm font-semibold text-default'>
        Çmimi sipas rrugës
      </Text>
      <Text className='text-xs text-secondary'>
        Depo → një objekt. Fiton mbi tarifën për km dhe çmimin e zakonshëm.
      </Text>
      {routes.map((r, i) => (
        <Box key={r.projectId} className='flex items-end gap-2'>
          <Text className='min-w-0 flex-1 truncate text-sm text-default'>
            {r.project}
          </Text>
          <TextInput
            className='w-28'
            aria-label={`Çmimi për ${r.project ?? ''}`}
            value={r.text}
            onChange={(e) =>
              onChange(
                routes.map((x, j) =>
                  j === i ? { ...x, text: e.currentTarget.value } : x,
                ),
              )
            }
            error={eurosToCents(r.text) === null ? ' ' : undefined}
          />
          <Button
            variant='subtle'
            color='neutral'
            size='compact-sm'
            aria-label={`Hiq ${r.project ?? ''}`}
            onClick={() => onChange(routes.filter((_, j) => j !== i))}
          >
            <IconTrash size={16} aria-hidden />
          </Button>
        </Box>
      ))}
      <Select
        placeholder='Shto një objekt…'
        searchable
        searchValue={q}
        onSearchChange={setQ}
        data={(projects.data ?? [])
          .filter((p) => !taken.has(p.id))
          .map((p) => ({ value: String(p.id), label: p.title }))}
        value={null}
        onChange={(x) => {
          const p = projects.data?.find((p) => String(p.id) === x);
          if (!p) return;
          onChange([
            ...routes,
            { projectId: p.id, project: p.title, priceCents: 0, text: '' },
          ]);
          setQ('');
        }}
        nothingFoundMessage='Asnjë objekt'
      />
    </Box>
  );
};

/** One vehicle: add or change. */
const VehicleForm = ({
  id,
  start,
  onDone,
}: {
  id: number | null;
  start: VehicleInput;
  onDone: () => void;
}) => {
  const save = useSaveVehicle();
  const carriers = useCarriers(true);
  const [v, setV] = useState(start);
  const [rate, setRate] = useState(
    start.ratePerKmCents ? String(start.ratePerKmCents / 100) : '',
  );
  const rateCents = eurosToCents(rate);
  const pick = v.carrierSupplierId
    ? String(v.carrierSupplierId)
    : v.carrier
      ? TYPED
      : OWN;
  const [price, setPrice] = useState(
    start.priceCents !== null ? String(start.priceCents / 100) : '',
  );
  const priceCents = eurosToCents(price);
  const [routes, setRoutes] = useState(
    (start.routePrices ?? []).map((r) => ({
      ...r,
      text: String(r.priceCents / 100),
    })),
  );
  const set = (patch: Partial<VehicleInput>) =>
    setV((x) => ({ ...x, ...patch }));
  const valid =
    routes.every((r) => eurosToCents(r.text) !== null) &&
    v.name.trim().length >= 2 &&
    v.maxKg > 0 &&
    v.palletPlaces > 0 &&
    (price.trim() === '' || priceCents !== null) &&
    (rate.trim() === '' || rateCents !== null);
  return (
    <Box className='flex flex-col gap-3 rounded-xl border border-line bg-surface-muted p-3'>
      <TextInput
        label='Emri'
        placeholder='rimorkio 13,6 m'
        value={v.name}
        onChange={(e) => set({ name: e.currentTarget.value })}
        required
      />
      <Select
        label='Transportuesi'
        description='Furnitorët e llojit «transport & shpedicion» (Financa)'
        data={[
          { value: OWN, label: 'Automjet i ACE-s' },
          ...(carriers.data ?? []).map((c) => ({
            value: String(c.id),
            label: c.name,
          })),
          // Only an old vehicle still has a typed carrier: pick its Furnitor.
          ...(pick === TYPED
            ? [{ value: TYPED, label: `${v.carrier} (pa Furnitor)` }]
            : []),
        ]}
        value={pick}
        allowDeselect={false}
        onChange={(x) => {
          if (x === OWN) set({ carrier: null, carrierSupplierId: null });
          else if (x === TYPED) {
            set({ carrierSupplierId: null, carrier: v.carrier ?? '' });
          } else if (x) {
            const c = carriers.data?.find((c) => String(c.id) === x);
            set({ carrierSupplierId: Number(x), carrier: c?.name ?? null });
          }
        }}
      />
      {pick === TYPED && (
        <Text className='text-xs text-warning-fg'>
          Transportuesi duhet të jetë Furnitor i llojit «transport &
          shpedicion»: shtojeni te Financa → Furnitorët, pastaj zgjidheni.
        </Text>
      )}
      {pick === OWN && (
        <TextInput
          label='Tarifa për km (€)'
          description='Automjeti i ACE-s: kostoja = tarifa × km vajtje-ardhje (caktohet me Erzën).'
          value={rate}
          onChange={(e) => setRate(e.currentTarget.value)}
          error={
            rate.trim() !== '' && rateCents === null
              ? 'Shkruani një shumë.'
              : undefined
          }
        />
      )}
      <Box className='grid grid-cols-2 gap-3'>
        <Select
          label='Madhësia'
          data={(Object.keys(VEHICLE_SIZE) as TruckAccess[]).map((k) => ({
            value: k,
            label: VEHICLE_SIZE[k],
          }))}
          value={v.size}
          onChange={(x) => x && set({ size: x as TruckAccess })}
          allowDeselect={false}
        />
        <TextInput
          label='Çmimi i zakonshëm (€)'
          value={price}
          onChange={(e) => setPrice(e.currentTarget.value)}
          error={
            price.trim() !== '' && priceCents === null
              ? 'Shkruani një shumë.'
              : undefined
          }
        />
        <NumberInput
          label='Mban deri (kg)'
          min={1}
          thousandSeparator='.'
          decimalSeparator=','
          allowDecimal={false}
          value={v.maxKg}
          onChange={(x) => set({ maxKg: typeof x === 'number' ? x : 0 })}
        />
        <NumberInput
          label='Vende paletash'
          min={1}
          allowDecimal={false}
          value={v.palletPlaces}
          onChange={(x) => set({ palletPlaces: typeof x === 'number' ? x : 0 })}
        />
      </Box>
      <Checkbox
        label='Ka vinç: e shkarkon vetë'
        checked={v.hasCrane}
        onChange={(e) => set({ hasCrane: e.currentTarget.checked })}
      />
      <RoutePrices routes={routes} onChange={setRoutes} />
      <TextInput
        label='Shënim'
        value={v.note ?? ''}
        onChange={(e) => set({ note: e.currentTarget.value || null })}
      />
      {id !== null && (
        <Switch
          label='Në përdorim'
          checked={v.active}
          onChange={(e) => set({ active: e.currentTarget.checked })}
        />
      )}
      <Box className='flex justify-end gap-2'>
        <Button variant='default' onClick={onDone}>
          Anulo
        </Button>
        <Button
          disabled={!valid}
          loading={save.isPending}
          onClick={() =>
            save.mutate(
              {
                id,
                input: {
                  ...v,
                  name: v.name.trim(),
                  carrier: v.carrier?.trim() || null,
                  priceCents,
                  ratePerKmCents: pick === OWN ? rateCents : null,
                  routePrices: routes.map((r) => ({
                    projectId: r.projectId,
                    priceCents: eurosToCents(r.text) ?? 0,
                  })),
                },
              },
              { onSuccess: onDone },
            )
          }
        >
          Ruaj
        </Button>
      </Box>
    </Box>
  );
};

/**
 * «Automjetet»: Besi's vehicles, set once (capacity, crane, usual price).
 * The plan ranks them for each load.
 */
const VehiclesDrawer = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const { me } = useTransportiMe();
  const query = useVehicles(opened, true);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const rows = query.data ?? [];
  return (
    <Drawer
      opened={opened}
      onClose={() => {
        setEditing(null);
        onClose();
      }}
      position='right'
      size='lg'
      title={
        <Text className='text-lg font-semibold text-default'>Automjetet</Text>
      }
      classNames={{ content: 'max-sm:!w-full max-sm:!max-w-full' }}
    >
      <Text className='mb-4 text-sm text-secondary'>
        Vendosen një herë. Aplikacioni propozon më të voglin që e mban
        ngarkesën, dhe kamionin me vinç vetëm kur objekti s’ka pajisje.
      </Text>
      <LoadState
        loading={query.isLoading}
        error={query.isError ? 'Automjetet nuk u ngarkuan.' : null}
        empty={null}
      >
        <Box className='flex flex-col gap-2'>
          {rows.map((v) =>
            editing === v.id ? (
              <VehicleForm
                key={v.id}
                id={v.id}
                start={toInput(v)}
                onDone={() => setEditing(null)}
              />
            ) : (
              <Box
                key={v.id}
                className={`flex items-start gap-3 rounded-xl border border-line p-3 ${v.active ? '' : 'opacity-60'}`}
              >
                <Box className='min-w-0 flex-1'>
                  <Box className='flex flex-wrap items-center gap-2'>
                    <Text className='text-sm font-semibold text-default'>
                      {v.carrier ? `${v.carrier} · ${v.name}` : v.name}
                    </Text>
                    {!v.active && (
                      <Badge size='sm' color='neutral' variant='light'>
                        Jo në përdorim
                      </Badge>
                    )}
                    {v.hasCrane && (
                      <Badge size='sm' variant='light'>
                        Me vinç
                      </Badge>
                    )}
                  </Box>
                  <Text className='text-xs text-secondary'>
                    {[
                      VEHICLE_SIZE[v.size],
                      `deri ${formatWeight(v.maxKg)}`,
                      `${v.palletPlaces} paleta`,
                      v.carrier ?? 'i ACE-s',
                      v.priceCents !== null ? formatEuro(v.priceCents) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  {v.note && (
                    <Text className='text-xs text-secondary'>{v.note}</Text>
                  )}
                </Box>
                {me.can.plan && (
                  <Button
                    size='compact-sm'
                    variant='subtle'
                    leftSection={<IconPencil size={14} />}
                    onClick={() => setEditing(v.id)}
                  >
                    Ndrysho
                  </Button>
                )}
              </Box>
            ),
          )}
          {rows.length === 0 && (
            <Text className='text-sm text-secondary'>Ende asnjë automjet.</Text>
          )}
          {me.can.plan &&
            (editing === 'new' ? (
              <VehicleForm
                id={null}
                start={EMPTY}
                onDone={() => setEditing(null)}
              />
            ) : (
              <Button
                variant='light'
                leftSection={<IconPlus size={16} />}
                className='self-start'
                onClick={() => setEditing('new')}
              >
                Shto automjet
              </Button>
            ))}
        </Box>
      </LoadState>
    </Drawer>
  );
};

export default VehiclesDrawer;
