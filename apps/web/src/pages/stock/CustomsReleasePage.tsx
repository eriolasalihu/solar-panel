import { Box, Button, Modal, Text, Textarea } from '@mantine/core';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Callout,
  ConfirmModal,
  DpPageHeader,
  LoadState,
  TagPill,
} from '@/components/common';
import {
  useCancelRelease,
  useCustoms,
  useRejectRelease,
} from '@/components/stock/customs/hooks/useCustoms';
import { useCustomsAccess } from '@/components/stock/customs/hooks/useCustomsAccess';
import { receiptDifference } from '@/components/stock/customs/model/customsMath';
import {
  destinationText,
  num,
  releaseChip,
} from '@/components/stock/customs/model/customsText';
import ReleaseSideCards from '@/components/stock/customs/track/ReleaseSideCards';
import StepsTimeline from '@/components/stock/customs/track/StepsTimeline';
import { STOCK_LOAD_ERRORS } from '@/config';
import { customsStockPath, ROUTE_PATHS } from '@/routes/paths';

/**
 * "Ndjekja e dërgesës" (U22): one release from customs to the site or
 * depot. Where the goods are, whose turn it is, and what changes when
 * they are received.
 */
const CustomsReleasePage = () => {
  const { number = '' } = useParams();
  const { state, today, isLoading, isError } = useCustoms();
  const access = useCustomsAccess();
  const reject = useRejectRelease();
  const cancel = useCancelRelease();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const release = state?.releases.find((r) => r.number === number) ?? null;
  const product =
    state?.products.find((p) => p.id === release?.productId) ?? null;
  const chip = release ? releaseChip(release, false) : null;
  const difference = release ? receiptDifference(release) : 0;

  return (
    <>
      <DpPageHeader
        title={
          release && product
            ? `${num(release.quantity)} × ${product.name}`
            : 'Ndjekja e dërgesës'
        }
        eyebrow={
          <Box component='nav' aria-label='Ku jeni'>
            <Link to={ROUTE_PATHS.STOCK} className='hover:underline'>
              Stoku
            </Link>
            {' › '}
            <Link to={customsStockPath()} className='hover:underline'>
              Doganor
            </Link>
            {' › '}
            <Link to={customsStockPath('levizje')} className='hover:underline'>
              Në lëvizje
            </Link>
            {' › '}
            <span className='font-mono'>{number}</span>
          </Box>
        }
        description={
          release &&
          chip && (
            <Box className='flex flex-wrap items-center gap-2'>
              <span>Nga dogana → {destinationText(release)}</span>
              <TagPill label={chip.label} tone={chip.tone} />
            </Box>
          )
        }
        action={
          <>
            {release && access.mayCancel(release) && (
              <Button
                size='sm'
                variant='subtle'
                color='danger'
                onClick={() => setCancelling(true)}
              >
                Anulo kërkesën
              </Button>
            )}
            <Button
              size='sm'
              variant='default'
              component={Link}
              to={customsStockPath('levizje')}
            >
              Kthehu te stoku
            </Button>
          </>
        }
      />

      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.products : null}
        empty={
          state !== null &&
          (!release || !product) &&
          `Dërgesa ${number} nuk u gjet. Kërkesat shembull zhduken kur faqja rifreskohet.`
        }
      >
        {state && release && product && (
          <Box className='mt-4 flex flex-col gap-4'>
            {release.status === 'rejected' && (
              <Callout tone='danger' title='Kërkesa u refuzua'>
                {release.rejectReason ?? 'Pa arsye të shkruar.'} Sasia u lirua
                nga rezervimi.
              </Callout>
            )}
            {release.status === 'cancelled' && (
              <Callout tone='neutral' title='Kërkesa u anulua'>
                Sasia u lirua nga rezervimi dhe mbetet në doganë.
              </Callout>
            )}
            {release.status === 'received' && difference !== 0 && (
              <Callout tone='warning' title='Sasia e pranuar ndryshon'>
                U dërguan {num(release.quantity)}, u pranuan{' '}
                {num(release.receivedQuantity ?? 0)}. Dallimi hap një problem te
                projekti.
              </Callout>
            )}
            <Box className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]'>
              <StepsTimeline
                release={release}
                settings={state.settings[product.id]}
                today={today}
                seesAmounts={access.seesAmounts}
                myTurn={access.isMyTurn(release)}
                by={access.me.name}
                onReject={() => setRejecting(true)}
              />
              <ReleaseSideCards
                release={release}
                product={product}
                state={state}
                today={today}
                seesAmounts={access.seesAmounts}
              />
            </Box>
          </Box>
        )}
      </LoadState>

      <Modal
        opened={rejecting}
        onClose={() => setRejecting(false)}
        title='Refuzo kërkesën'
        centered
      >
        <Textarea
          label='Arsyeja'
          placeholder='Pse refuzohet kërkesa?'
          autosize
          minRows={3}
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
        />
        <Text className='mt-2 text-caption text-secondary'>
          Kërkesa mbyllet dhe sasia lirohet nga rezervimi.
        </Text>
        <Box className='mt-4 flex justify-end gap-2'>
          <Button
            size='sm'
            variant='default'
            onClick={() => setRejecting(false)}
          >
            Mbyll
          </Button>
          <Button
            size='sm'
            color='danger'
            disabled={reason.trim() === ''}
            loading={reject.isPending}
            onClick={() =>
              reject.mutate(
                { number, reason: reason.trim() },
                { onSuccess: () => setRejecting(false) },
              )
            }
          >
            Refuzo
          </Button>
        </Box>
      </Modal>

      <ConfirmModal
        opened={cancelling}
        onClose={() => setCancelling(false)}
        title='Anulo kërkesën?'
        message='Sasia lirohet nga rezervimi dhe mbetet në doganë.'
        submitLabel='Anulo kërkesën'
        tone='danger'
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(number, { onSuccess: () => setCancelling(false) })
        }
      />
    </>
  );
};

export default CustomsReleasePage;
