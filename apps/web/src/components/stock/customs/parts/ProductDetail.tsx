import { Box, Button, Text } from '@mantine/core';
import { Link, useNavigate } from 'react-router-dom';
import { TagPill } from '@/components/common';
import {
  customsReleasePath,
  customsRequestPath,
  type CustomsRequestPrefill,
} from '@/routes/paths';
import { leftInShipment } from '../model/customsMath';
import {
  arrivedText,
  dayMonth,
  daysLeftText,
  DESTINATIONS,
  DOCUMENT_TONE,
  num,
  pieces,
} from '../model/customsText';
import type { ProductRow } from '../model/customsView';
import type { CustomsRelease, IsoDay, ShipmentDocument } from '../model/types';

interface ProductDetailProps {
  row: ProductRow;
  releases: CustomsRelease[];
  today: IsoDay;
  canRequest: boolean;
  onReserve: () => void;
}

const HEADING = 'text-label uppercase tracking-label text-secondary';

const documentLabel = ({ name, state }: ShipmentDocument) => {
  if (state === 'missing') {
    return `${name} mungon`;
  }
  return state === 'expected' ? `${name} pritet` : name;
};

/** Under a product row: where it came from, who holds it, what can be done. */
const ProductDetail = ({
  row,
  releases,
  today,
  canRequest,
  onReserve,
}: ProductDetailProps) => {
  const navigate = useNavigate();
  const { product, quantities, shipments, holds } = row;
  const requestPath = (prefill: CustomsRequestPrefill) =>
    customsRequestPath({ productId: product.id, ...prefill });
  return (
    <Box className='mx-4 mb-4 grid gap-5 rounded-tile bg-surface-muted p-4 lg:grid-cols-3'>
      <Box>
        <Text className={HEADING}>Nga cila dërgesë</Text>
        {shipments.map((shipment) => (
          <Box key={shipment.number} className='mt-2'>
            <Text className='text-lead text-default'>
              <span className='font-mono'>{shipment.number}</span> ·{' '}
              {pieces(leftInShipment(shipment, releases))}
            </Text>
            <Text className='mt-1 text-sub text-secondary'>
              {arrivedText(shipment.arrivedOn, today)} ·{' '}
              {shipment.dudOpened ? 'DUD i hapur' : 'DUD ende pa u hapur'}
            </Text>
            <Box className='mt-2 flex flex-wrap gap-1.5'>
              {shipment.documents.map((document) => (
                <TagPill
                  key={document.name}
                  label={documentLabel(document)}
                  tone={DOCUMENT_TONE[document.state]}
                />
              ))}
            </Box>
          </Box>
        ))}
      </Box>

      <Box>
        <Text className={HEADING}>Rezervimet</Text>
        {holds.length === 0 && (
          <Text className='mt-2 text-sub text-secondary'>
            Asnjë rezervim për këtë produkt.
          </Text>
        )}
        {holds.map((hold) => (
          <Box key={hold.key} className='mt-2'>
            <Box className='flex items-baseline justify-between gap-3'>
              <Text className='text-lead text-default'>
                {hold.project?.title ?? 'Për në depo'}
              </Text>
              <Text className='shrink-0 text-lead text-default'>
                {pieces(hold.quantity)}
              </Text>
            </Box>
            {hold.neededOn && (
              <Text className='mt-1 text-sub text-secondary'>
                Duhet në terren deri më {dayMonth(hold.neededOn)} (
                {daysLeftText(hold.neededOn, today)})
              </Text>
            )}
            {hold.release && (
              <Text
                component={Link}
                to={customsReleasePath(hold.release.number)}
                className='mt-1.5 inline-block text-sub font-bold text-primary-fg hover:underline'
              >
                Ndiq dërgesën {hold.release.number} →
              </Text>
            )}
          </Box>
        ))}
        {canRequest && (
          <Button
            size='sm'
            variant='default'
            className='mt-3'
            disabled={quantities.free === 0}
            onClick={onReserve}
          >
            Rezervo për projekt tjetër
          </Button>
        )}
      </Box>

      <Box>
        <Text className={HEADING}>
          Çka mund të bësh me {num(quantities.free)} të lirat
        </Text>
        <Box className='mt-2 flex flex-col gap-2'>
          {DESTINATIONS.map(({ value, label }, index) => (
            <Button
              key={value}
              size='sm'
              fullWidth
              variant={index === 0 ? 'filled' : 'light'}
              disabled={!canRequest || quantities.free === 0}
              onClick={() => void navigate(requestPath({ destination: value }))}
            >
              Zhdogano → {label.charAt(0).toLowerCase()}
              {label.slice(1)}
            </Button>
          ))}
        </Box>
        <Text className='mt-2 text-caption text-secondary'>
          Dogana paguhet vetëm për sasinë që del.
        </Text>
      </Box>
    </Box>
  );
};

export default ProductDetail;
