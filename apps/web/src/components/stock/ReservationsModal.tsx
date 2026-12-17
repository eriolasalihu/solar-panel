import { Anchor, Box, Modal, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useProductReservations } from '@/api/queries';
import { LoadState, TagPill } from '@/components/common';
import type { Tone } from '@/config';
import type { IReservation, IStockProduct } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, formatQuantity } from '@/utils';

const STATUS: Record<IReservation['status'], { label: string; tone: Tone }> = {
  MIRATUAR: { label: 'Kërkesë e miratuar', tone: 'primary' },
  KERKUAR: { label: 'Transport i kërkuar', tone: 'warning' },
  PLANIFIKUAR: { label: 'Transport i planifikuar', tone: 'info' },
};

const date = (d: string) => formatDate(d, 'd MMM yyyy');

/**
 * «Të zëna për projekte» → a click: each request that holds this product
 * (approved requests, Transporti requests not loaded yet): for which
 * project, how many, when, who asked and who approved.
 */
const ReservationsModal = ({
  product,
  opened,
  onClose,
}: {
  product: IStockProduct;
  opened: boolean;
  onClose: () => void;
}) => {
  const { data, isLoading, isError } = useProductReservations(
    opened ? product.id : null,
  );
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Të zëna për projekte'
      centered
      size='lg'
    >
      <LoadState
        loading={isLoading}
        error={
          isError
            ? 'Lista nuk u ngarkua. Kontrolloni internetin dhe provoni përsëri.'
            : null
        }
        empty={
          data && data.entries.length === 0 ? (
            <Text className='text-sm text-secondary'>
              Asnjë projekt nuk e ka zënë këtë produkt tani.
            </Text>
          ) : null
        }
        rows={3}
      >
        {data && (
          <Box className='flex flex-col gap-4'>
            <Box className='rounded-xl bg-surface-muted px-4 py-3'>
              <Text className='text-2xl font-extrabold tabular-nums text-default'>
                {formatQuantity(data.total, product.unit)}
              </Text>
              <Text className='text-sm text-secondary'>
                {product.name} të zëna për projekte: nuk mund t’u jepen të
                tjerëve deri sa të merren ose të anulohen.
              </Text>
            </Box>
            <Box component='ul' className='divide-y divide-line'>
              {data.entries.map((r) => (
                <Box
                  component='li'
                  key={`${r.kind}-${r.ref}`}
                  className='flex items-start justify-between gap-3 py-3'
                >
                  <Box className='min-w-0'>
                    <Text className='truncate text-sm font-semibold text-default'>
                      {r.project ? (
                        <Anchor
                          component={Link}
                          to={projectPath(r.project.id)}
                          inherit
                          onClick={onClose}
                        >
                          {r.project.title}
                        </Anchor>
                      ) : (
                        'Pa projekt'
                      )}
                    </Text>
                    <Box className='mt-1 flex flex-wrap items-center gap-2'>
                      <Text className='text-xs font-medium text-secondary'>
                        {r.ref}
                      </Text>
                      <TagPill
                        label={STATUS[r.status].label}
                        tone={STATUS[r.status].tone}
                      />
                    </Box>
                    <Text className='mt-1 text-xs text-secondary'>
                      Kërkoi {r.requestedBy?.fullName ?? '—'} më{' '}
                      {date(r.requestedAt)}
                      {r.approvedAt &&
                        ` · Miratoi ${r.approvedBy?.fullName ?? '—'} më ${date(r.approvedAt)}`}
                      {r.neededBy &&
                        ` · Duhet në objekt më ${date(r.neededBy)}`}
                    </Text>
                    {r.note && (
                      <Text className='mt-0.5 line-clamp-2 text-xs italic text-tertiary'>
                        «{r.note}»
                      </Text>
                    )}
                  </Box>
                  <Text className='shrink-0 text-sm font-semibold tabular-nums text-default'>
                    {formatQuantity(r.quantity, product.unit)}
                  </Text>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </LoadState>
    </Modal>
  );
};

export default ReservationsModal;
