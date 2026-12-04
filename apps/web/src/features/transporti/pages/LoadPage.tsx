import { Box, Button, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconCircle, IconCircleCheckFilled } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Callout, LoadState } from '@/components/common';
import { formatQuantity, formatWeekdayDate } from '@/utils';
import {
  HandlingCard,
  PhoneCard,
  PhoneHeader,
  SignaturePad,
  TripPhotos,
} from '@/features/transporti/components';
import { useLoadTrip, useReady, useTrip, useTransportiMe } from '../queries';
import { boardPath, projectTransportPath } from '../routes';
import { formatWeight } from '../shared/transporti-load';
import { HANDLING_LINES } from '../text';
import type { PhotoKind, TripLine } from '../api/transporti';

/** A line's weight from its pallets (0 when the packing is unknown). */
const lineKg = (l: TripLine) =>
  (l.pallets ?? 0) * (l.product.packing.palletWeightKg ?? 0);

/**
 * Telefon: «Ngarkimi» (the Ngarkimi board). The loader ticks each line as
 * it goes on the truck, takes two photos, writes the driver and the plate;
 * the driver signs the fletëdërgesa. «U ngarkua» takes the material out of
 * the depot ("në rrugë") and tells the receiver. A return is loaded the
 * same way on site.
 */
const LoadPage = () => {
  const id = Number(useParams().id);
  const { on } = useTransportiMe();
  const query = useTrip(Number.isInteger(id) && id > 0 ? id : null);
  const trip = query.data;
  const load = useLoadTrip();
  const ready = useReady();
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [driver, setDriver] = useState('');
  const [plate, setPlate] = useState('');
  const [signature, setSignature] = useState<string | null>(null);

  useEffect(() => {
    if (!trip) return;
    setDriver((v) => v || trip.driverName || '');
    setPlate((v) => v || trip.plate || '');
  }, [trip]);

  const toggle = (lineId: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });

  const isReturn = trip?.kind === 'KTHIM';
  const allChecked = !!trip && trip.lines.every((l) => checked.has(l.id));
  // L2 step 4: two photos, every time.
  const photoKinds: PhotoKind[] = isReturn
    ? ['KTHIM', 'RRIPAT']
    : ['NGARKESA', 'RRIPAT'];
  const photosMissing = photoKinds.filter(
    (k) => !trip?.photos.some((p) => p.kind === k),
  ).length;
  const canSubmit =
    !!trip?.can.load &&
    (isReturn || !!trip.readyAt) &&
    allChecked &&
    photosMissing === 0 &&
    driver.trim().length >= 2 &&
    plate.trim().length >= 2 &&
    !!signature;

  const from =
    trip?.kind === 'DIREKT_NGA_DOGANA'
      ? 'Dogana'
      : isReturn
        ? (trip?.project?.title ?? 'Objekti')
        : (trip?.from?.name ?? 'Depoja');
  const back = trip?.project
    ? projectTransportPath(trip.project.id)
    : boardPath();

  return (
    <Box className='mx-auto flex max-w-md flex-col gap-3 pb-28'>
      <LoadState
        loading={query.isLoading}
        error={
          !on && !query.isLoading
            ? 'Transporti nuk është aktiv.'
            : query.isError
              ? 'Transporti nuk u gjet.'
              : null
        }
        empty={null}
      >
        {trip && (
          <>
            <PhoneHeader
              back={back}
              title={`Ngarkimi · ${trip.number}`}
              subtitle={`${from} · ${formatWeekdayDate(trip.day)}, ${trip.loadAt ?? trip.windowFrom}`}
            />

            {trip.status !== 'PLANIFIKUAR' ? (
              <Callout tone='success' title='U ngarkua'>
                {trip.loadedBy ? `Ngarkoi ${trip.loadedBy.fullName}. ` : ''}
                {isReturn
                  ? 'Kthimi është në rrugë për në depo.'
                  : 'Materiali doli nga depoja dhe marrësi u njoftua.'}
              </Callout>
            ) : trip.waitsCustoms ? (
              <Callout tone='warning' title='Pret zhdoganimin'>
                {trip.customsRelease?.number}: malli ngarkohet vetëm pasi
                zhdoganimi shënohet te Stoku → Doganor.
              </Callout>
            ) : !trip.can.load ? (
              <Callout tone='info'>
                Ngarkimin e konfirmon menaxheri i stokut.
              </Callout>
            ) : (
              <>
                {!isReturn && !trip.readyAt && (
                  <Callout
                    tone='warning'
                    title='Objekti ende nuk ka thënë «Gati për pranim»'
                    action={
                      <Button
                        size='xs'
                        variant='light'
                        loading={ready.isPending}
                        onClick={() =>
                          ready.mutate({
                            id: trip.id,
                            note: 'Konfirmuar me telefon para ngarkimit',
                          })
                        }
                      >
                        Shëno pas telefonatës
                      </Button>
                    }
                  >
                    Telefononi{' '}
                    {trip.receivers.map((r) => r.fullName).join(', ')}. Asnjë
                    kamion nuk niset për një objekt që s’mund të shkarkojë.
                  </Callout>
                )}

                <PhoneCard
                  title='Çka ngarkohet'
                  note='Prek rreshtin kur paleta është në kamion.'
                >
                  <Box className='flex flex-col gap-1'>
                    {trip.lines.map((l) => {
                      const on = checked.has(l.id);
                      return (
                        <UnstyledButton
                          key={l.id}
                          onClick={() => toggle(l.id)}
                          aria-pressed={on}
                          className={`flex items-start gap-3 rounded-xl p-2 ${on ? 'bg-success-soft' : 'hover:bg-surface-muted'}`}
                        >
                          {on ? (
                            <IconCircleCheckFilled
                              size={24}
                              className='shrink-0 text-success-fg'
                              aria-hidden
                            />
                          ) : (
                            <IconCircle
                              size={24}
                              className='shrink-0 text-tertiary'
                              aria-hidden
                            />
                          )}
                          <Box className='min-w-0'>
                            <Text className='text-sm font-bold text-default'>
                              {l.product.name}
                              {l.condition === 'DEMTUAR' && ' (të dëmtuara)'}
                            </Text>
                            <Text className='text-sm text-default'>
                              {[
                                l.pallets ? `${l.pallets} paleta` : null,
                                formatQuantity(l.quantity, l.product.unit),
                                lineKg(l) ? formatWeight(lineKg(l)) : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </Box>
                        </UnstyledButton>
                      );
                    })}
                    {trip.emptyPallets > 0 && isReturn && (
                      <Text className='px-2 text-sm text-secondary'>
                        Edhe {trip.emptyPallets} paleta bosh.
                      </Text>
                    )}
                  </Box>
                </PhoneCard>

                <HandlingCard
                  lines={trip.lines}
                  fallback={HANDLING_LINES.slice(0, 3)}
                />

                <PhoneCard
                  title='Foto'
                  note={
                    photosMissing
                      ? 'Të dyja fotot duhen para «U ngarkua».'
                      : undefined
                  }
                >
                  <TripPhotos
                    tripId={trip.id}
                    photos={trip.photos}
                    slots={
                      isReturn
                        ? [
                            { kind: 'KTHIM', label: 'Çka kthehet' },
                            { kind: 'RRIPAT', label: 'Rripat' },
                          ]
                        : [
                            { kind: 'NGARKESA', label: 'Ngarkesa nga prapa' },
                            { kind: 'RRIPAT', label: 'Rripat' },
                          ]
                    }
                  />
                </PhoneCard>

                <PhoneCard title='Shoferi dhe automjeti'>
                  <Box className='flex flex-col gap-3'>
                    <TextInput
                      label='Shoferi'
                      placeholder='Emri dhe mbiemri'
                      value={driver}
                      onChange={(e) => setDriver(e.currentTarget.value)}
                    />
                    <TextInput
                      label='Targa'
                      placeholder='p.sh. 01-123-AB'
                      value={plate}
                      onChange={(e) => setPlate(e.currentTarget.value)}
                    />
                  </Box>
                </PhoneCard>

                <PhoneCard
                  title={`Fletëdërgesa ${trip.deliveryNote}`}
                  note='Një kopje shkon me kamionin, një mbetet në depo.'
                >
                  <SignaturePad
                    label='Nënshkrimi i shoferit'
                    onChange={setSignature}
                  />
                </PhoneCard>

                <Box className='fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0'>
                  <Button
                    size='lg'
                    radius='lg'
                    fullWidth
                    disabled={!canSubmit}
                    loading={load.isPending}
                    onClick={() =>
                      signature &&
                      load.mutate({
                        id: trip.id,
                        input: {
                          checkedLineIds: [...checked],
                          driverName: driver.trim(),
                          plate: plate.trim(),
                          signature,
                        },
                      })
                    }
                  >
                    U ngarkua
                    {!allChecked && ` (${checked.size}/${trip.lines.length})`}
                    {allChecked &&
                      photosMissing > 0 &&
                      ` · mungon ${photosMissing === 1 ? '1 foto' : '2 foto'}`}
                  </Button>
                  <Text className='mt-2 text-center text-xs text-secondary'>
                    {isReturn
                      ? 'Kthimi niset për në depo. Besi e numëron kur arrin.'
                      : 'Stoku del nga depoja dhe kalon “në rrugë”. Pranuesi merr njoftim.'}
                  </Text>
                </Box>
              </>
            )}
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default LoadPage;
