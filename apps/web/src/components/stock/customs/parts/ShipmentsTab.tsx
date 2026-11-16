import { Box, Text } from '@mantine/core';
import { TagPill } from '@/components/common';
import {
  daysInCustoms,
  holdsStock,
  leftInShipment,
  releasedFromShipment,
} from '../model/customsMath';
import { dayMonth, eur, num, pieces } from '../model/customsText';
import type {
  CustomsProduct,
  CustomsRelease,
  CustomsShipment,
  DocumentState,
  IsoDay,
} from '../model/types';

interface ShipmentsTabProps {
  shipments: CustomsShipment[];
  products: CustomsProduct[];
  releases: CustomsRelease[];
  today: IsoDay;
  seesAmounts: boolean;
}

interface FieldProps {
  label: string;
  value: string;
}

const Field = ({ label, value }: FieldProps) => (
  <Box className='min-w-0'>
    <Text className='text-caption text-secondary'>{label}</Text>
    <Text className='text-sub font-semibold text-default'>{value}</Text>
  </Box>
);

const documentsText = (shipment: CustomsShipment) => {
  const { documents } = shipment;
  const uploaded = documents.filter((d) => d.state === 'uploaded').length;
  const names = (state: DocumentState) =>
    documents
      .filter((d) => d.state === state)
      .map((d) => d.name)
      .join(', ');
  return [
    `${uploaded} nga ${documents.length}`,
    names('missing') && `mungon ${names('missing')}`,
    names('expected') && `pritet ${names('expected')}`,
  ]
    .filter(Boolean)
    .join(' · ');
};

/** One card per shipment: what arrived, from whom, and how much has left. */
const ShipmentsTab = ({
  shipments,
  products,
  releases,
  today,
  seesAmounts,
}: ShipmentsTabProps) => (
  <Box className='flex flex-col gap-3 p-4'>
    {shipments.length === 0 && (
      <Text className='p-2 text-sub text-secondary'>
        Ende nuk ka dërgesa në doganë.
      </Text>
    )}
    {shipments.map((shipment) => {
      const product = products.find((p) => p.id === shipment.productId);
      const released = releasedFromShipment(shipment.number, releases);
      const inProcess = releases
        .filter(holdsStock)
        .flatMap((r) => r.takenFrom)
        .filter((t) => t.shipment === shipment.number)
        .reduce((n, t) => n + t.quantity, 0);
      const days = daysInCustoms(shipment.arrivedOn, today);
      const storage =
        seesAmounts && shipment.storageCostPerDay !== null
          ? ` · ${eur(days * shipment.storageCostPerDay)}`
          : '';
      const share = (part: number) =>
        `${shipment.quantity > 0 ? (part / shipment.quantity) * 100 : 0}%`;
      return (
        <Box
          key={shipment.number}
          component='article'
          className='rounded-tile border border-line p-4'
        >
          <Box className='flex flex-wrap items-center gap-2'>
            <Text className='font-mono text-lead font-bold text-default'>
              {shipment.number}
            </Text>
            <TagPill
              label={
                leftInShipment(shipment, releases) > 0
                  ? 'Në doganë'
                  : 'Zhdoganuar'
              }
              tone={leftInShipment(shipment, releases) > 0 ? 'info' : 'neutral'}
            />
          </Box>
          <Text className='mt-1 text-sub text-secondary'>
            {pieces(shipment.quantity)} × {product?.name ?? 'Produkt'}
          </Text>
          <Box className='mt-3 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-5'>
            <Field label='Furnitori' value={shipment.supplier ?? '—'} />
            <Field label='Kontejneri' value={shipment.container ?? '—'} />
            <Field label='Mbërriti' value={dayMonth(shipment.arrivedOn)} />
            <Field label='Qëndrimi' value={`${num(days)} ditë${storage}`} />
            <Field label='Dokumentet' value={documentsText(shipment)} />
          </Box>
          <Box className='mt-4'>
            <Box className='flex h-1.5 overflow-hidden rounded-full bg-line'>
              <Box
                className='h-full bg-primary'
                style={{ width: share(released) }}
              />
              <Box
                className='h-full bg-warning-solid'
                style={{ width: share(inProcess) }}
              />
            </Box>
            <Text className='mt-1.5 text-caption text-secondary'>
              Zhdoganuar {num(released)} nga {num(shipment.quantity)}
              {inProcess > 0 && ` · ${num(inProcess)} në proces`}
            </Text>
          </Box>
        </Box>
      );
    })}
  </Box>
);

export default ShipmentsTab;
