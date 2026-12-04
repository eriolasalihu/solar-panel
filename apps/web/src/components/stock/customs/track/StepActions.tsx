import {
  Box,
  Button,
  FileButton,
  NumberInput,
  Text,
  TextInput,
} from '@mantine/core';
import { useState } from 'react';
import { CustomsTransportLink } from '@/features/transporti/components';
import { useTransportiMe } from '@/features/transporti/queries';
import useNotification from '@/hooks/useNotification';
import { useCompleteStep } from '@/components/stock/customs/hooks';
import {
  clampQuantity,
  type CustomsRelease,
  stepOwner,
  toPerson,
  type TransportDetails,
} from '@/components/stock/customs/model';

interface StepActionsProps {
  release: CustomsRelease;
  /** It is the logged-in person's turn on this step. */
  myTurn: boolean;
  /** Their name, as the step records it. */
  by: string;
  onReject: () => void;
}

const EMPTY_TRANSPORT: TransportDetails = {
  carrier: '',
  truckPlate: '',
  driverPhone: '',
  pickupOn: null,
  cost: null,
};

/**
 * The buttons of the current step. The person whose turn it is gets the
 * step's own actions; everyone else only the reminder.
 */
const StepActions = ({ release, myTurn, by, onReject }: StepActionsProps) => {
  const notify = useNotification();
  const complete = useCompleteStep();
  const [proof, setProof] = useState<string | null>(release.paymentProof);
  const [dud, setDud] = useState('');
  const [transport, setTransport] = useState(EMPTY_TRANSPORT);
  const [received, setReceived] = useState(release.quantity);
  const [photos, setPhotos] = useState<string[]>([]);

  const owner = stepOwner(release.currentStep, release);
  // Transporti on: a site release goes to the site as a Transporti trip.
  const transporti = useTransportiMe().on && release.destination === 'site';
  const tripLink = transporti && (
    <CustomsTransportLink
      number={release.number}
      projectId={release.project?.id ?? null}
    />
  );
  const done = (input: Parameters<typeof complete.mutate>[0]) =>
    complete.mutate(input);
  const base = { number: release.number, step: release.currentStep, by };
  const setField = (change: Partial<TransportDetails>) =>
    setTransport((current) => ({ ...current, ...change }));
  const transportReady =
    transport.carrier.trim() !== '' &&
    transport.truckPlate.trim() !== '' &&
    transport.pickupOn !== null;

  // For everyone but the person the step waits on.
  const reminder = (!myTurn || by !== owner) && (
    <Button
      size='sm'
      variant='default'
      onClick={() =>
        notify.success(
          `Kujtesa për ${toPerson(owner)} dërgohet kur të lidhet sistemi (shembull).`,
        )
      }
    >
      Kujtoje {toPerson(owner)}
    </Button>
  );

  if (!myTurn) {
    return (
      <>
        {release.currentStep >= 5 && tripLink}
        <Box className='mt-3 flex flex-wrap gap-2'>{reminder}</Box>
      </>
    );
  }

  switch (release.currentStep) {
    case 2:
      return (
        <Box className='mt-3 flex flex-wrap gap-2'>
          <Button
            size='sm'
            loading={complete.isPending}
            onClick={() => done(base)}
          >
            Aprovo
          </Button>
          <Button size='sm' variant='light' color='danger' onClick={onReject}>
            Refuzo
          </Button>
          {reminder}
        </Box>
      );
    case 3:
      return (
        <>
          <Box className='mt-3 flex flex-wrap gap-2'>
            <FileButton
              accept='application/pdf,image/*'
              onChange={(file) => file && setProof(file.name)}
            >
              {(props) => (
                <Button size='sm' {...props}>
                  Ngarko dëshminë e pagesës
                </Button>
              )}
            </FileButton>
            <Button
              size='sm'
              variant='light'
              disabled={!proof}
              loading={complete.isPending}
              onClick={() =>
                done({ ...base, paymentProof: proof ?? undefined })
              }
            >
              Shëno si të paguar
            </Button>
            {reminder}
          </Box>
          {proof && (
            <Text className='mt-2 text-caption text-secondary'>
              Dëshmia: {proof} (shembull, nuk ruhet)
            </Text>
          )}
        </>
      );
    case 4:
      return (
        <Box className='mt-3 flex flex-wrap items-end gap-2'>
          <TextInput
            size='sm'
            label='Nr. i DUD-it'
            value={dud}
            onChange={(e) => setDud(e.currentTarget.value)}
          />
          <Button
            size='sm'
            disabled={dud.trim() === ''}
            loading={complete.isPending}
            onClick={() => done({ ...base, dudNumber: dud.trim() })}
          >
            Shëno si të liruar
          </Button>
          {reminder}
        </Box>
      );
    case 5:
      if (transporti) {
        return (
          <>
            {tripLink}
            <Box className='mt-3 flex flex-wrap gap-2'>{reminder}</Box>
          </>
        );
      }
      return (
        <>
          <Box className='mt-3 grid gap-2 sm:grid-cols-3'>
            <TextInput
              size='sm'
              label='Transportuesi'
              placeholder='kompania ose shoferi'
              value={transport.carrier}
              onChange={(e) => setField({ carrier: e.currentTarget.value })}
            />
            <TextInput
              size='sm'
              label='Targa e kamionit'
              placeholder='p.sh. 01-123-AB'
              value={transport.truckPlate}
              onChange={(e) => setField({ truckPlate: e.currentTarget.value })}
            />
            <TextInput
              size='sm'
              label='Telefoni i shoferit'
              placeholder='+383 …'
              value={transport.driverPhone}
              onChange={(e) => setField({ driverPhone: e.currentTarget.value })}
            />
            <TextInput
              size='sm'
              type='date'
              label='Marrja nga dogana'
              value={transport.pickupOn ?? ''}
              onChange={(e) =>
                setField({ pickupOn: e.currentTarget.value || null })
              }
            />
            <NumberInput
              size='sm'
              label='Kostoja e transportit (€)'
              placeholder='0,00'
              min={0}
              decimalScale={2}
              decimalSeparator=','
              thousandSeparator='.'
              hideControls
              value={transport.cost ?? ''}
              onChange={(v) => setField({ cost: v === '' ? null : Number(v) })}
            />
          </Box>
          <Box className='mt-3 flex flex-wrap gap-2'>
            <Button
              size='sm'
              disabled={!transportReady}
              loading={complete.isPending}
              onClick={() => done({ ...base, transport })}
            >
              Cakto transportin
            </Button>
            {reminder}
          </Box>
        </>
      );
    case 6:
      return (
        <Box className='mt-3 flex flex-wrap items-end gap-2'>
          <NumberInput
            size='sm'
            label='Sasia e pranuar (copë)'
            className='w-[180px]'
            min={0}
            allowDecimal={false}
            thousandSeparator='.'
            decimalSeparator=','
            value={received}
            onChange={(v) =>
              setReceived(clampQuantity(Number(v), release.quantity * 2))
            }
          />
          <FileButton
            multiple
            accept='image/*'
            onChange={(files) => setPhotos(files.map((file) => file.name))}
          >
            {(props) => (
              <Button size='sm' variant='default' {...props}>
                {photos.length > 0 ? `Foto: ${photos.length}` : 'Shto foto'}
              </Button>
            )}
          </FileButton>
          <Button
            size='sm'
            loading={complete.isPending}
            onClick={() =>
              done({
                ...base,
                receivedQuantity: received,
                receiptPhotos: photos,
              })
            }
          >
            Konfirmo pranimin
          </Button>
          {reminder}
        </Box>
      );
    default:
      return null;
  }
};

export default StepActions;
