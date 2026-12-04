import { Box, Button, NumberInput, Text, Textarea } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Callout, LoadState } from '@/components/common';
import { formatQuantity, formatWeekdayDate } from '@/utils';
import {
  BounceModal,
  CheckList,
  HandlingCard,
  PhoneCard,
  PhoneHeader,
  SignaturePad,
  Stepper,
  TripPhotos,
} from '@/features/transporti/components';
import type { TripLine, TripPage } from '../api/transporti';
import {
  useReady,
  useReceiveReturn,
  useReceiveTrip,
  useTrip,
  useTransportiMe,
} from '../queries';
import { boardPath, projectTransportPath } from '../routes';
import { HANDLING_LINES } from '../text';

/**
 * What the receiver counts per line: pallets when the packing is known
 * (pieces otherwise), and of them, damaged pallets and broken pieces.
 */
type Answer = {
  pallets: number;
  pieces: number;
  damagedPallets: number;
  broken: number;
};

/** Pallets loaded on a line (null: packing unknown, counted in pieces). */
const loadedPallets = (l: TripLine) => {
  const per = l.product.packing.piecesPerPallet;
  if (!per) return null;
  return l.pallets ?? Math.ceil((l.loaded ?? l.quantity) / per);
};

/** Pieces that arrived: whole pallets, never more than were loaded. */
const receivedPieces = (l: TripLine, a: Answer) => {
  const loaded = l.loaded ?? 0;
  const pallets = loadedPallets(l);
  const per = l.product.packing.piecesPerPallet;
  if (pallets === null || !per) return Math.min(loaded, a.pieces);
  return a.pallets >= pallets ? loaded : Math.min(loaded, a.pallets * per);
};

const fresh = (l: TripLine): Answer => ({
  pallets: loadedPallets(l) ?? 0,
  pieces: l.loaded ?? l.quantity,
  damagedPallets: 0,
  broken: 0,
});

const nowHour = () =>
  new Date().toLocaleTimeString('sq-AL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

/** "Kthimi": a return riding on this truck, counted in at the depot. */
const ReturnCount = ({ trip }: { trip: TripPage }) => {
  const count = useReceiveReturn();
  const [n, setN] = useState<Record<number, number>>({});
  const lines = trip.returnLines.filter(
    (l) => l.loaded !== null && l.received === null,
  );
  return (
    <PhoneCard
      title='Kthimi u pranua në depo'
      note='Të mirat kthehen në stokun e lirë; të dëmtuarat shkojnë te “Dëmtuar”.'
    >
      <Box className='flex flex-col gap-3'>
        {lines.map((l) => (
          <Box key={l.id}>
            <Text className='text-sm font-semibold text-default'>
              {l.product.name}
              {l.condition === 'DEMTUAR' ? ' · të dëmtuara' : ' · të mira'}
            </Text>
            <Stepper
              size='md'
              label={l.product.name}
              value={n[l.id] ?? l.loaded ?? 0}
              max={l.loaded ?? 0}
              onChange={(v) => setN((p) => ({ ...p, [l.id]: v }))}
            />
          </Box>
        ))}
        <Button
          size='lg'
          radius='lg'
          loading={count.isPending}
          onClick={() =>
            count.mutate({
              id: trip.id,
              lines: lines.map((l) => ({
                lineId: l.id,
                quantity: n[l.id] ?? l.loaded ?? 0,
              })),
            })
          }
        >
          Kthimi u pranua në depo
        </Button>
      </Box>
    </PhoneCard>
  );
};

/**
 * Telefon: «Pranimi» (the Pranimi board). The day before: «Gati për
 * pranim». At the truck: count the pallets, not the panels; «Krejt në
 * rregull» or «Ka dëmtim ose mungesë» with photos, written before signing;
 * the receiver signs on the screen. A return trip is received the same way
 * at the depot.
 */
const ReceivePage = () => {
  const id = Number(useParams().id);
  const { me } = useTransportiMe();
  // A field reporter too, for the own site (inside /raportuesi).
  const on = me.enabled;
  const field = !me.can.view && !!me.can.receiveOwn;
  const [bouncing, setBouncing] = useState(false);
  const query = useTrip(Number.isInteger(id) && id > 0 ? id : null);
  const trip = query.data;
  const receive = useReceiveTrip();
  const ready = useReady();
  const [mode, setMode] = useState<'ok' | 'remark'>('ok');
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [handed, setHanded] = useState<Record<number, number>>({});
  const [note, setNote] = useState('');
  const [signature, setSignature] = useState<string | null>(null);

  useEffect(() => {
    if (!trip) return;
    setAnswers(Object.fromEntries(trip.lines.map((l) => [l.id, fresh(l)])));
  }, [trip]);

  const set = (l: TripLine, patch: Partial<Answer>) =>
    setAnswers((prev) => ({
      ...prev,
      [l.id]: { ...(prev[l.id] ?? fresh(l)), ...patch },
    }));

  const lines = trip?.lines ?? [];
  const isReturn = trip?.kind === 'KTHIM';
  const answer = (l: TripLine): Answer => answers[l.id] ?? fresh(l);
  // "Sa erdhën? 10 nga 10 paleta"
  const palletLines = lines.filter((l) => loadedPallets(l) !== null);
  const expected = palletLines.reduce((n, l) => n + (loadedPallets(l) ?? 0), 0);
  const counted = palletLines.reduce((n, l) => n + answer(l).pallets, 0);
  // Something short: «Krejt në rregull» is no longer an answer.
  const short = lines.some(
    (l) => receivedPieces(l, answer(l)) < (l.loaded ?? 0),
  );
  const remark = !isReturn && (short || mode === 'remark');
  const damagedPallets = lines.reduce(
    (n, l) => n + answer(l).damagedPallets,
    0,
  );
  const broken = lines.reduce((n, l) => n + answer(l).broken, 0);
  const received = lines.reduce((n, l) => n + receivedPieces(l, answer(l)), 0);
  const remarkFound = short || broken > 0 || damagedPallets > 0;
  // §6: damage goes with a photo, so a claim is not lost for lack of evidence.
  // Both: "Foto: paleta" and "Foto: panelet" (the server asks for both).
  const damagePhoto =
    !!trip?.photos.some((p) => p.kind === 'PALETA') &&
    !!trip?.photos.some((p) => p.kind === 'PANELET');
  const needsPhoto = remark && (broken > 0 || damagedPallets > 0);
  const canSubmit =
    !!trip?.can.receive &&
    !!signature &&
    (!remark || (remarkFound && note.trim().length > 0)) &&
    (!needsPhoto || damagePhoto);

  const damageWords = [
    damagedPallets
      ? `${damagedPallets} ${damagedPallets === 1 ? 'paletë' : 'paleta'} e dëmtuar`
      : null,
    broken ? `${broken} copë të thyera` : null,
    short
      ? `${(expected || lines.reduce((n, l) => n + (l.loaded ?? 0), 0)) - (expected ? counted : received)} ${expected ? 'paleta' : 'copë'} mungojnë`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const submit = () => {
    if (!trip || !signature) return;
    receive.mutate({
      id: trip.id,
      input: {
        lines: lines.map((l) => {
          const a = answer(l);
          const got = receivedPieces(l, a);
          return {
            lineId: l.id,
            received: got,
            damaged: remark ? Math.min(a.broken, got) : 0,
          };
        }),
        note: remark
          ? [damageWords, note.trim()].filter(Boolean).join('. ')
          : null,
        handedOver: trip.returnLines.map((l) => ({
          lineId: l.id,
          quantity: handed[l.id] ?? l.quantity,
        })),
        signature,
      },
    });
  };

  const place = isReturn
    ? (trip?.to?.name ?? 'Depoja')
    : (trip?.project?.title ?? 'Objekti');
  const back = field
    ? '/raportuesi'
    : trip?.project
      ? projectTransportPath(trip.project.id)
      : boardPath();
  const product = lines[0]?.product.name ?? '';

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
              title={`Pranimi · ${trip.number}`}
              subtitle={`${place} · ${formatWeekdayDate(trip.day)}, ${
                trip.status === 'NE_RRUGE'
                  ? nowHour()
                  : `${trip.windowFrom}–${trip.windowTo}`
              }`}
            />

            {trip.bounced && (
              <Callout tone='danger' title='E kthyer'>
                {trip.bounced.reason}. Materiali mbetet në kamion derisa Besi
                cakton ditën e re.
              </Callout>
            )}
            {trip.held && trip.status === 'PLANIFIKUAR' && (
              <Callout tone='warning' title='E mbajtur'>
                Objekti nuk tha «Gati» deri në 16:00. Konfirmoni tani, ose Besi
                cakton një ditë tjetër.
              </Callout>
            )}
            {trip.can.bounce && (
              <Button
                variant='light'
                color='danger'
                radius='lg'
                onClick={() => setBouncing(true)}
              >
                Kamioni nuk mund të shkarkohet
              </Button>
            )}
            <BounceModal
              trip={bouncing ? trip : null}
              seeCost={trip.can.seeCost}
              onClose={() => setBouncing(false)}
            />

            {trip.status === 'PLANIFIKUAR' &&
              (trip.readyAt ? (
                <Callout tone='success' title='Gati për pranim'>
                  {trip.readyBy?.fullName} e konfirmoi. Do të njoftoheni kur
                  kamioni niset.
                </Callout>
              ) : trip.can.ready ? (
                <PhoneCard title='Dita para'>
                  <Text className='mb-3 text-sm'>
                    A është objekti gati: hyrja e kamionit, mjeti i ngritjes,
                    vendi për paletat dhe ju (ose zëvendësi) në vend më{' '}
                    {formatWeekdayDate(trip.day)}, {trip.windowFrom}–
                    {trip.windowTo}?
                  </Text>
                  <Button
                    size='lg'
                    radius='lg'
                    fullWidth
                    loading={ready.isPending}
                    onClick={() => ready.mutate({ id: trip.id })}
                  >
                    Gati për pranim
                  </Button>
                </PhoneCard>
              ) : (
                <Callout tone='info'>Transporti është planifikuar.</Callout>
              ))}

            {(trip.status === 'DOREZUAR' || trip.status === 'MBYLLUR') && (
              <Callout
                tone={trip.receipt === 'ME_VEREJTJE' ? 'warning' : 'success'}
                title={
                  trip.receipt === 'ME_VEREJTJE'
                    ? 'U pranua me vërejtje'
                    : 'U pranua'
                }
              >
                Nënshkroi {trip.receivedBy?.fullName}.
                {trip.receiptNote ? ` “${trip.receiptNote}”` : ''}
              </Callout>
            )}
            {(trip.status === 'DOREZUAR' || trip.status === 'MBYLLUR') &&
              trip.receiverSignatureImage && (
                <PhoneCard title={`Fletëdërgesa ${trip.deliveryNote}`}>
                  <img
                    src={trip.receiverSignatureImage}
                    alt='Nënshkrimi i pranuesit'
                    className='h-24 w-full rounded-lg border border-line object-contain'
                  />
                </PhoneCard>
              )}
            {trip.can.receiveReturn && <ReturnCount trip={trip} />}

            {trip.status === 'NE_RRUGE' && !trip.can.receive && (
              <Callout tone='info'>
                {isReturn
                  ? 'Kthimin e pranon depoja.'
                  : 'Materialin e pranon marrësi i objektit.'}
              </Callout>
            )}

            {trip.status === 'NE_RRUGE' && trip.can.receive && (
              <>
                <PhoneCard
                  title='Sa erdhën?'
                  note={
                    expected
                      ? `${product} · numëro paletat, jo panelet.`
                      : 'Numëroni copat që erdhën.'
                  }
                >
                  {expected > 0 && (
                    <Text className='mb-2 text-2xl font-bold text-default'>
                      {counted} nga {expected} paleta
                    </Text>
                  )}
                  <Box className='flex flex-col gap-3'>
                    {lines.map((l) => {
                      const a = answer(l);
                      const pallets = loadedPallets(l);
                      return (
                        <Box key={l.id}>
                          {lines.length > 1 && (
                            <Text className='text-sm font-semibold text-default'>
                              {l.product.name}
                            </Text>
                          )}
                          {pallets !== null ? (
                            <Stepper
                              size='md'
                              label={`Paleta: ${l.product.name}`}
                              unit='paleta'
                              value={a.pallets}
                              max={pallets}
                              onChange={(v) => set(l, { pallets: v })}
                            />
                          ) : (
                            <NumberInput
                              label={`${l.product.name}: sa erdhën (nga ${formatQuantity(l.loaded ?? 0, l.product.unit)})`}
                              min={0}
                              max={l.loaded ?? 0}
                              allowDecimal={false}
                              value={a.pieces}
                              onChange={(v) =>
                                set(l, {
                                  pieces: typeof v === 'number' ? v : 0,
                                })
                              }
                            />
                          )}
                        </Box>
                      );
                    })}
                  </Box>
                </PhoneCard>

                {!isReturn && (
                  <PhoneCard title='Si erdhën?'>
                    <Box className='flex flex-col gap-2'>
                      <Button
                        size='lg'
                        radius='lg'
                        variant={remark ? 'default' : 'filled'}
                        disabled={short}
                        onClick={() => setMode('ok')}
                      >
                        Krejt në rregull
                      </Button>
                      <Button
                        size='lg'
                        radius='lg'
                        variant={remark ? 'filled' : 'default'}
                        onClick={() => setMode('remark')}
                      >
                        Ka dëmtim ose mungesë
                      </Button>
                    </Box>
                  </PhoneCard>
                )}

                {remark && (
                  <PhoneCard title='Çka është dëmtuar'>
                    {damageWords && (
                      <Text className='mb-2 text-sm text-default'>
                        {damageWords}
                      </Text>
                    )}
                    <Box className='mb-3 flex flex-col gap-3'>
                      {lines.map((l) => {
                        const a = answer(l);
                        const pallets = loadedPallets(l);
                        return (
                          <Box key={l.id} className='grid grid-cols-2 gap-2'>
                            {pallets !== null && (
                              <NumberInput
                                label='Paleta të dëmtuara'
                                min={0}
                                max={a.pallets}
                                allowDecimal={false}
                                value={a.damagedPallets}
                                onChange={(v) =>
                                  set(l, {
                                    damagedPallets:
                                      typeof v === 'number' ? v : 0,
                                  })
                                }
                              />
                            )}
                            <NumberInput
                              label={
                                pallets !== null
                                  ? 'Panele të thyera'
                                  : 'Copë të dëmtuara'
                              }
                              min={0}
                              max={receivedPieces(l, a)}
                              allowDecimal={false}
                              value={a.broken}
                              onChange={(v) =>
                                set(l, {
                                  broken: typeof v === 'number' ? v : 0,
                                })
                              }
                            />
                          </Box>
                        );
                      })}
                    </Box>
                    <TripPhotos
                      tripId={trip.id}
                      photos={trip.photos}
                      slots={[
                        { kind: 'PALETA', label: 'Paleta' },
                        { kind: 'PANELET', label: 'Panelet' },
                      ]}
                    />
                    {needsPhoto && !damagePhoto && (
                      <Text className='mt-2 text-sm font-semibold text-warning-fg'>
                        Bëni të dyja fotot e dëmtimit (paleta dhe panelet): pa
                        to reklamacioni mund të humbasë.
                      </Text>
                    )}
                    <Textarea
                      className='mt-3'
                      label='Çka mungon ose është e dëmtuar'
                      value={note}
                      onChange={(e) => setNote(e.currentTarget.value)}
                      autosize
                      minRows={2}
                      required
                    />
                    <Box className='mt-3 flex gap-2 rounded-xl bg-warning-soft p-3 text-sm text-warning-fg'>
                      <IconAlertTriangle
                        size={16}
                        className='mt-0.5 shrink-0'
                        aria-hidden
                      />
                      Shkruaje dëmtimin në fletëdërgesë para se të nënshkruash.
                    </Box>
                  </PhoneCard>
                )}

                {trip.returnLines.length > 0 && (
                  <PhoneCard
                    title='Çka kthehet me këtë kamion'
                    note={`Besi e numëron në depo.${trip.emptyPallets ? ` Edhe ${trip.emptyPallets} paleta bosh.` : ''}`}
                  >
                    <Box className='flex flex-col gap-3'>
                      {trip.returnLines.map((l) => (
                        <Box key={l.id}>
                          <Text className='text-sm font-semibold text-default'>
                            {l.product.name}
                            {l.condition === 'DEMTUAR' ? ' · të dëmtuara' : ''}
                          </Text>
                          <Stepper
                            size='md'
                            label={`Kthehen: ${l.product.name}`}
                            value={handed[l.id] ?? l.quantity}
                            max={l.quantity}
                            onChange={(v) =>
                              setHanded((p) => ({ ...p, [l.id]: v }))
                            }
                          />
                        </Box>
                      ))}
                    </Box>
                  </PhoneCard>
                )}

                {!isReturn && (
                  <HandlingCard
                    lines={trip.lines}
                    fallback={HANDLING_LINES.slice(3, 5)}
                  />
                )}

                {!isReturn && (
                  <PhoneCard title='Ku vendosen'>
                    <CheckList
                      lines={[
                        trip.site?.palletPlace
                          ? `Paletat: ${trip.site.palletPlace}.`
                          : 'Në vendin e caktuar për paletat.',
                        'Jo njëra mbi tjetrën. Kutitë mbeten të mbyllura deri në montim.',
                        ...HANDLING_LINES.slice(3, 4),
                      ]}
                    />
                  </PhoneCard>
                )}

                <PhoneCard title='Çka bën aplikacioni'>
                  <CheckList
                    lines={
                      isReturn
                        ? [
                            'Të mirat hyjnë në stokun e lirë të depos.',
                            'Të dëmtuarat shkojnë te “Dëmtuar” dhe presin vendimin e stokut.',
                          ]
                        : [
                            `${received - (remark ? broken : 0)} copë hyjnë në stokun e objektit${remark && broken ? `, ${broken} te “Dëmtuar”` : ''}.`,
                            remark
                              ? 'Hapet një problem te projekti, me fotot.'
                              : 'Faza e Terrenit e sheh materialin në objekt.',
                            ...(remark && trip.carrier
                              ? ['Përgatitet ankesa për transportuesin.']
                              : []),
                          ]
                    }
                  />
                </PhoneCard>

                <PhoneCard title='Nënshkrimi i pranuesit'>
                  <SignaturePad
                    label='Nënshkruaj këtu'
                    onChange={setSignature}
                  />
                </PhoneCard>

                <Box className='fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0'>
                  <Button
                    size='lg'
                    radius='lg'
                    fullWidth
                    disabled={!canSubmit}
                    loading={receive.isPending}
                    onClick={submit}
                  >
                    {remark ? 'U pranua me vërejtje' : 'U pranua'}
                  </Button>
                </Box>
              </>
            )}
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default ReceivePage;
