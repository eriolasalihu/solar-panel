import { Anchor, Box, Button, Text } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { formatQuantity } from '@/utils';
import { useProductPlaces, useTransportiMe } from '../queries';
import { projectTransportPath, tripPath } from '../routes';
import { formatWeight } from '../shared/transporti-load';
import PackingModal from './PackingModal';

/**
 * L4 "Stoku: five places for every item": Doganor · Depo (which) · Në
 * rrugë (which trip) · Në objekt (which project) · Dëmtuar.
 */
const ProductPlacesCard = ({ productId }: { productId: number }) => {
  const { on, me } = useTransportiMe();
  const query = useProductPlaces(productId, on);
  const [packing, setPacking] = useState(false);
  const d = query.data;
  if (!on || !d) return null;
  const pk = d.product.packing;
  const unit = d.product.unit;
  const q = (n: number) => formatQuantity(n, unit);
  const places: {
    label: string;
    value: number;
    detail: ReactNode;
  }[] = [
    {
      label: 'Doganor',
      value: d.customs.quantity,
      detail: d.customs.reserved
        ? `${q(d.customs.reserved)} të rezervuara`
        : null,
    },
    {
      label: 'Depo',
      value: d.depot.quantity,
      detail: d.depot.warehouse?.name ?? null,
    },
    {
      label: 'Në rrugë',
      value: d.onRoad.quantity + d.customs.released,
      detail: (
        <>
          {d.onRoad.trips.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ', '}
              <Anchor component={Link} to={tripPath(t.id)} className='text-xs'>
                {t.number}
              </Anchor>
              {t.back ? ' (kthim)' : ''}
              {t.missing ? ` (${t.missing} mungojnë, pa u sqaruar)` : ''}
            </span>
          ))}
          {d.customs.released > 0 &&
            `${d.onRoad.trips.length ? ' · ' : ''}${q(d.customs.released)} nga dogana`}
        </>
      ),
    },
    {
      label: 'Në objekt',
      value: d.onSite.quantity,
      detail: (
        <>
          {d.onSite.projects.slice(0, 4).map((p, i) => (
            <span key={p.id}>
              {i > 0 && ', '}
              <Anchor
                component={Link}
                to={projectTransportPath(p.id)}
                className='text-xs'
              >
                {p.title}
              </Anchor>{' '}
              {q(p.quantity)}
            </span>
          ))}
          {d.onSite.projects.length > 4 &&
            ` · edhe ${d.onSite.projects.length - 4}`}
        </>
      ),
    },
    {
      label: 'Dëmtuar',
      value: d.damaged.quantity,
      detail: d.damaged.quantity ? 'pret vendimin' : null,
    },
  ];
  return (
    <Panel
      title='Ku është materiali'
      description='Pesë vendet e çdo produkti: dogana, depoja, rruga, objektet, të dëmtuarat.'
      compact
    >
      <Box className='grid grid-cols-2 gap-3 sm:grid-cols-5'>
        {places.map((p) => (
          <Box key={p.label} className='rounded-xl border border-line p-3'>
            <Text className='text-xs font-semibold uppercase tracking-wide text-secondary'>
              {p.label}
            </Text>
            <Text className='text-lg font-bold tabular-nums text-default'>
              {q(p.value)}
            </Text>
            {p.detail ? (
              <Text className='text-xs text-secondary'>{p.detail}</Text>
            ) : null}
          </Box>
        ))}
      </Box>
      {/* Rule 1: each product carries its packing (from the maker's list). */}
      <Box className='mt-3 flex flex-wrap items-center gap-x-3 gap-y-1'>
        <Text className='text-sm text-secondary'>
          Paketimi:{' '}
          {pk.piecesPerPallet
            ? `${pk.piecesPerPallet} copë për paletë${pk.palletWeightKg ? ` · ${formatWeight(pk.palletWeightKg)}` : ''}${pk.palletStackable ? ' · dy paleta njëra mbi tjetrën' : ''}`
            : 'nuk dihet: pesha dhe paletat nuk numërohen'}
        </Text>
        {me.can.editPacking && (
          <Button
            size='compact-sm'
            variant='light'
            onClick={() => setPacking(true)}
          >
            {pk.piecesPerPallet ? 'Ndrysho paketimin' : 'Shto paketimin'}
          </Button>
        )}
      </Box>
      <PackingModal
        product={d.product}
        opened={packing}
        onClose={() => setPacking(false)}
      />
    </Panel>
  );
};

export default ProductPlacesCard;
