import {
  ActionIcon,
  Box,
  NumberInput,
  SegmentedControl,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { DayInput, FormModal } from '@/components/common';
import { useDepotOptions, useDepotTrip, useVehicles } from '../queries';
import { tripPath } from '../routes';
import { eurosToCents } from '../text';

type Kind = 'HYRJE_NE_DEPO' | 'MES_DEPOVE';
type Source = 'FURNITOR' | 'DOGANA';

/**
 * A depot trip (blueprint §2, kinds 3 and 4): into the depot from a
 * Furnitor or customs, or between two depots. Besi plans it; it is
 * loaded and received on the same phone screens.
 */
const DepotTripModal = ({
  opened,
  today,
  onClose,
}: {
  opened: boolean;
  today: string;
  onClose: () => void;
}) => {
  const options = useDepotOptions(opened);
  const vehicles = useVehicles(opened);
  const create = useDepotTrip();
  const navigate = useNavigate();
  const [kind, setKind] = useState<Kind>('HYRJE_NE_DEPO');
  const [source, setSource] = useState<Source>('FURNITOR');
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const [fromId, setFromId] = useState<string | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [lines, setLines] = useState<
    { productId: string | null; quantity: number | string }[]
  >([{ productId: null, quantity: '' }]);
  const [day, setDay] = useState<string | null>(today);
  const [from, setFrom] = useState('08:00');
  const [to, setTo] = useState('10:00');
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (!opened) return;
    setDay(today);
    setLines([{ productId: null, quantity: '' }]);
  }, [opened, today]);

  const o = options.data;
  const release = o?.releases.find((r) => String(r.id) === releaseId);
  const priceCents = price.trim() ? eurosToCents(price) : null;
  const goodLines = lines.filter(
    (l) => l.productId && typeof l.quantity === 'number' && l.quantity > 0,
  );
  const valid =
    !!toId &&
    !!day &&
    from < to &&
    !!vehicleId &&
    (kind === 'MES_DEPOVE'
      ? !!fromId && fromId !== toId && goodLines.length > 0
      : source === 'DOGANA'
        ? !!release
        : !!supplierId && goodLines.length > 0) &&
    (price.trim() === '' || priceCents !== null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!valid || !toId || !day || !vehicleId) return;
    const viaCustoms = kind === 'HYRJE_NE_DEPO' && source === 'DOGANA';
    create.mutate(
      {
        kind,
        fromSupplierId:
          kind === 'HYRJE_NE_DEPO' && !viaCustoms ? Number(supplierId) : null,
        customsReleaseId: viaCustoms && release ? release.id : null,
        fromWarehouseId: kind === 'MES_DEPOVE' ? Number(fromId) : null,
        toWarehouseId: Number(toId),
        lines:
          viaCustoms && release
            ? [{ productId: release.productId, quantity: release.quantity }]
            : goodLines.map((l) => ({
                productId: Number(l.productId),
                quantity: l.quantity as number,
              })),
        day,
        windowFrom: from,
        windowTo: to,
        vehicleId: Number(vehicleId),
        priceCents,
      },
      {
        onSuccess: (t) => {
          onClose();
          void navigate(tripPath(t.id));
        },
      },
    );
  };

  const depots = (o?.warehouses ?? []).map((w) => ({
    value: String(w.id),
    label: w.name,
  }));

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Lëvizje depoje'
      submitLabel='Planifiko'
      onSubmit={submit}
      loading={create.isPending}
      disabled={!valid}
    >
      <SegmentedControl
        fullWidth
        value={kind}
        onChange={(v) => setKind(v as Kind)}
        data={[
          { value: 'HYRJE_NE_DEPO', label: 'Hyrje në depo' },
          { value: 'MES_DEPOVE', label: 'Mes depove' },
        ]}
      />
      {kind === 'HYRJE_NE_DEPO' ? (
        <>
          <SegmentedControl
            fullWidth
            size='xs'
            value={source}
            onChange={(v) => setSource(v as Source)}
            data={[
              { value: 'FURNITOR', label: 'Nga një furnitor' },
              { value: 'DOGANA', label: 'Nga dogana' },
            ]}
          />
          {source === 'FURNITOR' ? (
            <Select
              label='Furnitori'
              searchable
              data={(o?.suppliers ?? []).map((x) => ({
                value: String(x.id),
                label: x.name,
              }))}
              value={supplierId}
              onChange={setSupplierId}
            />
          ) : (
            <Select
              label='Zhdoganimi'
              description='Stoku → Doganor e numëron mallin në depo.'
              data={(o?.releases ?? []).map((r) => ({
                value: String(r.id),
                label: `${r.number} · ${r.quantity} ${r.product.name}`,
              }))}
              value={releaseId}
              onChange={setReleaseId}
            />
          )}
        </>
      ) : (
        <Select
          label='Nga depoja'
          data={depots}
          value={fromId}
          onChange={setFromId}
        />
      )}
      <Select label='Në depon' data={depots} value={toId} onChange={setToId} />
      {!(kind === 'HYRJE_NE_DEPO' && source === 'DOGANA') && (
        <Box className='flex flex-col gap-2'>
          <Text className='text-sm font-medium'>Materiali</Text>
          {lines.map((l, i) => (
            <Box key={i} className='flex items-end gap-2'>
              <Select
                className='flex-1'
                aria-label='Produkti'
                searchable
                data={(o?.products ?? []).map((p) => ({
                  value: String(p.id),
                  label: `${p.name} · ${p.sku}`,
                }))}
                value={l.productId}
                onChange={(v) =>
                  setLines((ls) =>
                    ls.map((x, j) => (j === i ? { ...x, productId: v } : x)),
                  )
                }
              />
              <NumberInput
                className='w-28'
                aria-label='Sasia'
                min={1}
                allowDecimal={false}
                value={l.quantity}
                onChange={(v) =>
                  setLines((ls) =>
                    ls.map((x, j) => (j === i ? { ...x, quantity: v } : x)),
                  )
                }
              />
              <ActionIcon
                variant='subtle'
                aria-label='Hiqe rreshtin'
                disabled={lines.length === 1}
                onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Box>
          ))}
          <Box>
            <ActionIcon
              variant='light'
              aria-label='Shto një rresht'
              onClick={() =>
                setLines((ls) => [...ls, { productId: null, quantity: '' }])
              }
            >
              <IconPlus size={16} />
            </ActionIcon>
          </Box>
        </Box>
      )}
      <DayInput
        label='Dita'
        value={day}
        onChange={setDay}
        minDate={today}
        required
      />
      <Box className='grid grid-cols-2 gap-3'>
        <TimeInput
          label='Shkarkimi nga'
          value={from}
          onChange={(e) => setFrom(e.currentTarget.value)}
        />
        <TimeInput
          label='deri'
          value={to}
          onChange={(e) => setTo(e.currentTarget.value)}
        />
      </Box>
      <Select
        label='Automjeti'
        data={(vehicles.data ?? []).map((v) => ({
          value: String(v.id),
          label: v.carrier ? `${v.carrier} · ${v.name}` : v.name,
        }))}
        value={vehicleId}
        onChange={setVehicleId}
      />
      <TextInput
        label='Çmimi i dakorduar (€)'
        description='Bosh: çmimi i zakonshëm i automjetit.'
        value={price}
        onChange={(e) => setPrice(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default DepotTripModal;
