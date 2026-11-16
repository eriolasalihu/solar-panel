import { Box, Text, Title } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import { customsSum } from '../model/customsMath';
import {
  destinationText,
  eur,
  momentText,
  num,
  ofPerson,
  pieces,
  STEP_NAMES,
  stepOwner,
  STEPS,
} from '../model/customsText';
import type {
  CustomsRelease,
  IsoDay,
  ProductCustomsSettings,
  StepNumber,
  StepRecord,
} from '../model/types';
import StepActions from './StepActions';

interface StepsTimelineProps {
  release: CustomsRelease;
  settings: ProductCustomsSettings | undefined;
  today: IsoDay;
  seesAmounts: boolean;
  myTurn: boolean;
  /** The logged-in person's name. */
  by: string;
  onReject: () => void;
}

const stepName = (step: StepNumber, release: CustomsRelease) => {
  if (step !== 6) {
    return STEP_NAMES[step];
  }
  return release.destination === 'site'
    ? 'Pranimi në terren'
    : 'Pranimi në depo';
};

/** What was done at a finished step. */
const doneText = (record: StepRecord, release: CustomsRelease) => {
  const who = record.doneBy;
  switch (record.step) {
    case 1:
      return `${who} kërkoi ${pieces(release.quantity)}: ${destinationText(release)}.`;
    case 2:
      return release.takenFrom.length > 0
        ? `${who} e aprovoi. ${pieces(release.quantity)} u rezervuan nga dërgesa ${release.takenFrom.map((t) => t.shipment).join(', ')}.`
        : `${who} e aprovoi.`;
    case 3:
      return `${who} e pagoi doganën${release.paymentProof ? ' dhe ngarkoi dëshminë' : ''}.`;
    case 4:
      return `Malli doli nga depoja doganore${release.dudNumber ? ` · DUD ${release.dudNumber}` : ''}.`;
    case 5:
      return release.transport
        ? `${who} caktoi transportin: ${release.transport.carrier}, ${release.transport.truckPlate}.`
        : `${who} caktoi transportin.`;
    default:
      return `${who} konfirmoi ${pieces(release.receivedQuantity ?? release.quantity)}${release.receiptPhotos.length > 0 ? `, me ${release.receiptPhotos.length} foto` : ''}.`;
  }
};

/** What will happen at a step that has not started. */
const comingText = (step: StepNumber, release: CustomsRelease) => {
  switch (step) {
    case 2:
      return `${stepOwner(2, release)} e aprovon kërkesën, ose e refuzon me arsye.`;
    case 3:
      return 'Erza e paguan doganën dhe ngarkon dëshminë e pagesës.';
    case 4:
      return `Shkruhet numri i DUD-it dhe malli del nga depoja doganore. Stoku doganor zbret për ${num(release.quantity)}.`;
    case 5:
      return 'Besi cakton kamionin, shoferin dhe orën. Fletëdërgesa krijohet vetë dhe shoferi e merr me vete.';
    case 6:
      return release.destination === 'site'
        ? `${release.receiver ?? 'Pranuesi'} numëron paletat, bën foto dhe konfirmon sasinë. Nëse mungon ose është dëmtuar diçka, hapet problem te ${release.project?.title ?? 'projekti'}.`
        : 'Besi e pranon në depo dhe stoku normal rritet.';
    default:
      return '';
  }
};

const CIRCLE =
  'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-caption font-bold';

/**
 * "Rruga e mallit": the six steps on a vertical line. Done: a navy circle
 * with a check. Current: an amber ring, in a highlighted box with whose
 * turn it is and the actions. Coming: a grey circle with its number.
 */
const StepsTimeline = ({
  release,
  settings,
  today,
  seesAmounts,
  myTurn,
  by,
  onReject,
}: StepsTimelineProps) => {
  const open = release.status === 'open';
  // Rejected or cancelled: the road stops at the step it was waiting on.
  const stopped =
    release.status === 'rejected' || release.status === 'cancelled';
  const stoppedText =
    release.status === 'rejected'
      ? `U refuzua: ${release.rejectReason ?? 'pa arsye të shkruar'}.`
      : 'Kërkesa u anulua këtu.';
  const titleEnd: Record<CustomsRelease['status'], string> = {
    open: `hapi ${release.currentStep} nga 6`,
    received: 'përfunduar',
    rejected: 'refuzuar',
    cancelled: 'anuluar',
  };
  const sum = settings ? customsSum(release.quantity, settings) : null;
  return (
    <Card padding='none' className='p-5'>
      <Title order={2} className='text-title text-default'>
        Rruga e mallit · {titleEnd[release.status]}
      </Title>
      <Box component='ol' className='m-0 mt-4 list-none p-0'>
        {STEPS.map((step) => {
          const record = release.done.find((d) => d.step === step);
          const current = open && step === release.currentStep;
          const last = step === 6;
          const stoppedHere = stopped && step === release.currentStep;
          const skipped = stopped && step > release.currentStep;
          const owner = stepOwner(step, release);
          return (
            <Box
              component='li'
              key={step}
              aria-current={current ? 'step' : undefined}
              className='relative flex gap-3 pb-5 last:pb-0'
            >
              {!last && (
                <Box
                  aria-hidden
                  className={cx(
                    'absolute bottom-0 left-[13px] top-7 w-0.5',
                    record ? 'bg-primary' : 'bg-line-strong',
                  )}
                />
              )}
              <Box
                className={cx(
                  CIRCLE,
                  record && 'bg-primary text-on-primary',
                  current &&
                    'border-2 border-warning-solid bg-surface text-warning-fg',
                  stoppedHere &&
                    'border-2 border-danger-solid bg-surface text-danger-fg',
                  !record &&
                    !current &&
                    !stoppedHere &&
                    'border-2 border-line-strong bg-surface text-secondary',
                )}
              >
                {record ? (
                  <IconCheck size={15} stroke={3} aria-label='E kryer' />
                ) : (
                  step
                )}
              </Box>
              <Box
                className={cx(
                  'min-w-0 flex-1',
                  current &&
                    'rounded-tile border border-warning-line bg-warning-soft/60 p-4',
                )}
              >
                <Box className='flex flex-wrap items-baseline justify-between gap-x-3'>
                  <Text
                    className={cx(
                      'text-lead font-bold',
                      skipped ? 'text-tertiary' : 'text-default',
                    )}
                  >
                    {step} · {stepName(step, release)}
                  </Text>
                  {record && (
                    <Text className='text-caption text-secondary'>
                      {momentText(record.doneAt, today)}
                    </Text>
                  )}
                  {current && (
                    <Text className='text-caption font-bold text-warning-fg'>
                      radha e {ofPerson(owner)} · pret që nga{' '}
                      {momentText(release.waitingSince, today)}
                    </Text>
                  )}
                </Box>
                {record && (
                  <Text className='text-sub text-secondary'>
                    {doneText(record, release)}
                  </Text>
                )}
                {stoppedHere && (
                  <Text className='text-sub font-semibold text-danger-fg'>
                    {stoppedText}
                  </Text>
                )}
                {skipped && (
                  <Text className='text-sub text-tertiary'>Nuk u krye.</Text>
                )}
                {!record && !current && !stopped && (
                  <Text className='text-sub text-secondary'>
                    {comingText(step, release)}
                  </Text>
                )}
                {current && (
                  <>
                    {step === 3 && seesAmounts && sum ? (
                      <Text className='mt-1 text-sub text-secondary'>
                        <b className='mr-2 text-[22px] font-extrabold text-default'>
                          {eur(sum.toPay)}
                        </b>
                        taksa doganore + TVSH për {pieces(release.quantity)}
                      </Text>
                    ) : (
                      <Text className='mt-1 text-sub text-secondary'>
                        {comingText(step, release)}
                      </Text>
                    )}
                    <StepActions
                      // Each step starts with its own empty fields.
                      key={step}
                      release={release}
                      myTurn={myTurn}
                      by={by}
                      onReject={onReject}
                    />
                  </>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
};

export default StepsTimeline;
