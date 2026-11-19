import { Box, Button, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { TagPill } from '@/components/common';
import { customsReleasePath } from '@/routes/paths';
import {
  arrivedText,
  type CustomsRelease,
  dayMonth,
  daysLeftText,
  DOCUMENT_TONE,
  type IsoDay,
  leftInShipment,
  pieces,
  type ProductRow,
  type ShipmentDocument,
} from '@/components/stock/customs/model';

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
  const { quantities, shipments, holds } = row;
  const noneFree = quantities.free === 0;
  return (
    <Box className='mx-4 mb-4 overflow-hidden rounded-tile bg-surface-muted'>
      <Box className='grid gap-5 p-4 lg:grid-cols-2 lg:gap-8'>
        <Box>
          <Text className={HEADING}>Nga cila dërgesë</Text>
          {shipments.map((shipment) => (
            <Box key={shipment.number} className='mt-2'>
              <Box className='flex items-baseline justify-between gap-3'>
                <Text className='font-mono text-lead text-default'>
                  {shipment.number}
                </Text>
                <Text className='shrink-0 text-lead text-default'>
                  {pieces(leftInShipment(shipment, releases))}
                </Text>
              </Box>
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
        </Box>
      </Box>

      {canRequest && (
        <Box className='flex flex-col gap-3 border-t border-line p-4 lg:flex-row lg:items-center lg:justify-between'>
          <Box>
            <Text className='text-lead text-default'>
              {pieces(quantities.free)} të lira
            </Text>
            <Text className='text-caption text-secondary'>
              Dogana paguhet vetëm për sasinë që del.
            </Text>
          </Box>
          <Box className='flex flex-wrap gap-2'>
            <Button
              size='sm'
              className='grow sm:grow-0'
              variant='default'
              disabled={noneFree}
              onClick={onReserve}
            >
              Rezervo për projekt tjetër
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default ProductDetail;
