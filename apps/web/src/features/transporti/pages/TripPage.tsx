import { Box, Button, Image, Table, Text } from '@mantine/core';
import {
  IconArrowBackUp,
  IconCalendarEvent,
  IconFileText,
  IconPrinter,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Callout,
  DpPageHeader,
  LoadState,
  Panel,
  StatusPill,
} from '@/components/common';
import { formatQuantity, formatWeekdayDate } from '@/utils';
import {
  BounceModal,
  CloseTripModal,
  RescheduleModal,
  SettleMissingModal,
  type MissingLine,
} from '@/features/transporti/components';
import type { TripLine } from '../api/transporti';
import { useTrip, useTransportiMe } from '../queries';
import {
  boardPath,
  documentPath,
  loadPath,
  projectTransportPath,
  receivePath,
} from '../routes';
import { formatEuro, formatWeight } from '../shared/transporti-load';
import {
  BOUNCED_LOOK,
  CUSTOMS_LOOK,
  HELD_LOOK,
  KIND_LABEL,
  LATE_LOOK,
  REMARK_LOOK,
  routeWords,
  TRIP_LOOKS,
  UNLOADING,
  windowText,
} from '../text';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <Box className='flex flex-col gap-0.5'>
    <Text className='text-xs uppercase tracking-wide text-secondary'>
      {label}
    </Text>
    <Box className='text-sm text-default'>{children}</Box>
  </Box>
);

const when = (iso: string | null, who: { fullName: string } | null) =>
  iso
    ? `${new Date(iso).toLocaleString('sq-AL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })}${who ? ` · ${who.fullName}` : ''}`
    : '—';

const LinesTable = ({
  lines,
  onSettle,
}: {
  lines: TripLine[];
  onSettle: ((l: TripLine) => void) | null;
}) => (
  <Table.ScrollContainer minWidth={560}>
    <Table verticalSpacing='xs'>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Produkti</Table.Th>
          <Table.Th className='text-right'>Planifikuar</Table.Th>
          <Table.Th className='text-right'>Ngarkuar</Table.Th>
          <Table.Th className='text-right'>Pranuar</Table.Th>
          <Table.Th className='text-right'>Dëmtuar</Table.Th>
          <Table.Th>Mungon</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {lines.map((l) => (
          <Table.Tr key={l.id}>
            <Table.Td>
              <Text className='text-sm font-medium'>{l.product.name}</Text>
              <Text className='text-xs text-secondary'>
                {l.requestNumber}
                {l.pallets ? ` · ${l.pallets} paleta` : ''}
              </Text>
            </Table.Td>
            <Table.Td className='text-right'>
              {formatQuantity(l.quantity, l.product.unit)}
            </Table.Td>
            <Table.Td className='text-right'>{l.loaded ?? '—'}</Table.Td>
            <Table.Td className='text-right'>{l.received ?? '—'}</Table.Td>
            <Table.Td className='text-right'>{l.damaged || '—'}</Table.Td>
            <Table.Td>
              {l.missing > 0 ? (
                l.missingOutcome ? (
                  <Text className='text-sm'>
                    {l.missing} ·{' '}
                    {l.missingOutcome === 'ARRITEN' ? 'arritën' : 'humbën'}
                  </Text>
                ) : onSettle ? (
                  <Button
                    size='compact-xs'
                    variant='light'
                    color='warning'
                    onClick={() => onSettle(l)}
                  >
                    {l.missing} në rrugë · vendos
                  </Button>
                ) : (
                  <Text className='text-sm text-warning-fg'>
                    {l.missing} në rrugë
                  </Text>
                )
              ) : (
                '—'
              )}
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  </Table.ScrollContainer>
);

/**
 * One trip's own page (blueprint §9 «Transporti»): the route, the day and
 * the window (with the crane's hours on a roof), the vehicle, the driver,
 * the fletëdërgesa and the DUD, the lines as planned, loaded and received,
 * the photos, both signatures, the remarks, the claim and the bill. From
 * here: the two phone screens, the papers to print, «E kthyer», another
 * day, closing and the missing pieces.
 */
const TripPage = () => {
  const id = Number(useParams().id);
  const { me } = useTransportiMe();
  const query = useTrip(Number.isInteger(id) && id > 0 ? id : null);
  const trip = query.data;
  const [bouncing, setBouncing] = useState(false);
  const [moving, setMoving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [missing, setMissing] = useState<MissingLine | null>(null);

  const back = trip?.project
    ? projectTransportPath(trip.project.id)
    : boardPath();

  return (
    <Box className='flex flex-col gap-5'>
      <LoadState
        loading={query.isLoading}
        error={
          !me.enabled && !query.isLoading
            ? 'Transporti nuk është aktiv.'
            : query.isError
              ? 'Transporti nuk u gjet.'
              : null
        }
        empty={null}
      >
        {trip && (
          <>
            <DpPageHeader
              eyebrow={
                <Link to={back} className='hover:underline'>
                  {trip.project ? trip.project.title : 'Stoku · Transporti'}
                </Link>
              }
              title={`${trip.number} · ${KIND_LABEL[trip.kind]}`}
              description={`${routeWords(trip).from} → ${routeWords(trip).to} · ${formatWeekdayDate(trip.day)}, ${windowText(trip)}`}
              action={
                <Box className='flex flex-wrap gap-2'>
                  {trip.can.load && (
                    <Button component={Link} to={loadPath(trip.id)}>
                      Ngarko
                    </Button>
                  )}
                  {(trip.can.receive || trip.can.ready) && (
                    <Button component={Link} to={receivePath(trip.id)}>
                      {trip.can.receive ? 'Prano' : 'Gati për pranim'}
                    </Button>
                  )}
                  <Button
                    component={Link}
                    to={documentPath(trip.id, 'fletedergesa')}
                    variant='default'
                    leftSection={<IconPrinter size={16} />}
                  >
                    Fletëdërgesa
                  </Button>
                  {trip.carrier && trip.can.seeCost && (
                    <Button
                      component={Link}
                      to={documentPath(trip.id, 'porosia')}
                      variant='default'
                      leftSection={<IconFileText size={16} />}
                    >
                      Porosia për transportuesin
                    </Button>
                  )}
                </Box>
              }
            />

            <Box className='flex flex-wrap gap-2'>
              <StatusPill look={TRIP_LOOKS[trip.status]} />
              {trip.waitsCustoms && <StatusPill look={CUSTOMS_LOOK} />}
              {trip.held && <StatusPill look={HELD_LOOK} />}
              {trip.bounced && <StatusPill look={BOUNCED_LOOK} />}
              {trip.late && <StatusPill look={LATE_LOOK} />}
              {trip.receipt === 'ME_VEREJTJE' && (
                <StatusPill look={REMARK_LOOK} />
              )}
            </Box>

            {trip.held && (
              <Callout tone='warning' title='E mbajtur'>
                {trip.held.reason} Telefononi marrësin dhe shënoni «Gati», ose
                caktoni një ditë tjetër.
              </Callout>
            )}
            {trip.bounced && (
              <Callout tone='danger' title='E kthyer: nuk u shkarkua'>
                {trip.bounced.reason}. Materiali është ende në kamion, «në
                rrugë», derisa Besi cakton ditën e re.
              </Callout>
            )}
            {trip.late && (
              <Callout tone='danger' title='Me vonesë'>
                Pritej deri {trip.windowTo} dhe ende nuk është pranuar.
              </Callout>
            )}

            {(trip.can.bounce || trip.can.reschedule || trip.can.close) && (
              <Box className='flex flex-wrap gap-2'>
                {trip.can.bounce && (
                  <Button
                    variant='light'
                    color='danger'
                    leftSection={<IconArrowBackUp size={16} />}
                    onClick={() => setBouncing(true)}
                  >
                    Kamioni nuk u shkarkua
                  </Button>
                )}
                {trip.can.reschedule && (
                  <Button
                    variant='light'
                    leftSection={<IconCalendarEvent size={16} />}
                    onClick={() => setMoving(true)}
                  >
                    Ditë tjetër
                  </Button>
                )}
                {trip.can.close && (
                  <Button variant='light' onClick={() => setClosing(true)}>
                    Mbyll me çmimin përfundimtar
                  </Button>
                )}
              </Box>
            )}

            <Box className='grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
              <Box className='flex flex-col gap-5'>
                <Panel title='Rruga dhe automjeti'>
                  <Box className='grid gap-4 sm:grid-cols-3'>
                    <Fact label='Nga'>{routeWords(trip).from}</Fact>
                    <Fact label='Te'>{routeWords(trip).to}</Fact>
                    <Fact label='Dita'>
                      {formatWeekdayDate(trip.day)}
                      {trip.loadAt ? ` · ngarkimi ${trip.loadAt}` : ''}
                    </Fact>
                    <Fact label='Shkarkimi'>{windowText(trip)}</Fact>
                    {trip.craneFrom && trip.craneTo && (
                      <Fact label='Vinçi në objekt'>
                        {trip.craneFrom}–{trip.craneTo}
                      </Fact>
                    )}
                    {trip.site && (
                      <Fact label='Si shkarkohet'>
                        {UNLOADING[trip.site.unloading]}
                      </Fact>
                    )}
                    <Fact label='Automjeti'>
                      {trip.carrier ? `${trip.carrier} · ` : ''}
                      {trip.vehicle}
                    </Fact>
                    <Fact label='Shoferi'>
                      {trip.driverName ?? '—'}
                      {trip.plate ? ` · ${trip.plate}` : ''}
                    </Fact>
                    <Fact label='Fletëdërgesa'>{trip.deliveryNote}</Fact>
                    {trip.customsRelease && (
                      <Fact label='Zhdoganimi'>
                        {trip.customsRelease.number}
                        {trip.customsRelease.dud
                          ? ` · DUD ${trip.customsRelease.dud}`
                          : ''}
                      </Fact>
                    )}
                    <Fact label='Ngarkesa'>
                      {trip.load.pallets ? `${trip.load.pallets} paleta` : ''}
                      {trip.load.kg ? ` · ${formatWeight(trip.load.kg)}` : ''}
                    </Fact>
                  </Box>
                </Panel>

                <Panel title='Materiali'>
                  <LinesTable
                    lines={trip.lines}
                    onSettle={
                      trip.can.settleMissing
                        ? (l) =>
                            setMissing({
                              lineId: l.id,
                              tripNumber: trip.number,
                              productName: l.product.name,
                              missing: l.missing,
                            })
                        : null
                    }
                  />
                  {trip.returnLines.length > 0 && (
                    <>
                      <Text className='mt-4 text-sm font-semibold'>
                        Kthimi me të njëjtin kamion
                      </Text>
                      <LinesTable lines={trip.returnLines} onSettle={null} />
                    </>
                  )}
                  {trip.receiptNote && (
                    <Text className='mt-3 text-sm'>
                      <strong>Vërejtja te fletëdërgesa:</strong>{' '}
                      {trip.receiptNote}
                    </Text>
                  )}
                </Panel>

                <Panel
                  title='Fotot'
                  description='Ngarkesa dhe rripat në depo; paleta dhe panelet në objekt.'
                >
                  {trip.photos.length ? (
                    <Box className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
                      {trip.photos.map((p) => (
                        <a
                          key={p.id}
                          href={p.url}
                          target='_blank'
                          rel='noreferrer'
                          className='flex flex-col gap-1'
                        >
                          <Image
                            src={p.url}
                            alt={p.label}
                            radius='md'
                            h={120}
                            fit='cover'
                          />
                          <Text className='text-xs text-secondary'>
                            {p.label}
                          </Text>
                        </a>
                      ))}
                    </Box>
                  ) : (
                    <Text className='text-sm text-secondary'>
                      Ende pa foto.
                    </Text>
                  )}
                </Panel>
              </Box>

              <Box className='flex flex-col gap-5'>
                <Panel title='Hapat'>
                  <Box className='flex flex-col gap-3'>
                    <Fact label='Planifikuar'>
                      {when(trip.plannedAt, trip.plannedBy)}
                    </Fact>
                    <Fact label='Gati për pranim'>
                      {when(trip.readyAt, trip.readyBy)}
                      {trip.readyNote ? ` · ${trip.readyNote}` : ''}
                    </Fact>
                    <Fact label='U ngarkua'>
                      {when(trip.loadedAt, trip.loadedBy)}
                    </Fact>
                    <Fact label='U pranua'>
                      {when(trip.receivedAt, trip.receivedBy)}
                    </Fact>
                    <Fact label='U mbyll'>
                      {when(trip.closedAt, trip.closedBy)}
                    </Fact>
                  </Box>
                </Panel>

                <Panel title='Nënshkrimet'>
                  <Box className='grid grid-cols-2 gap-3'>
                    <Fact label='Shoferi'>
                      {trip.driverSignatureImage ? (
                        <Image
                          src={trip.driverSignatureImage}
                          alt='Nënshkrimi i shoferit'
                          className='rounded-md border border-line bg-surface'
                        />
                      ) : (
                        '—'
                      )}
                      <Text className='text-xs text-secondary'>
                        {trip.driverName ?? ''}
                      </Text>
                    </Fact>
                    <Fact label='Marrësi'>
                      {trip.receiverSignatureImage ? (
                        <Image
                          src={trip.receiverSignatureImage}
                          alt='Nënshkrimi i marrësit'
                          className='rounded-md border border-line bg-surface'
                        />
                      ) : (
                        '—'
                      )}
                      <Text className='text-xs text-secondary'>
                        {trip.receivedBy?.fullName ?? ''}
                      </Text>
                    </Fact>
                  </Box>
                </Panel>

                {trip.can.seeCost && (
                  <Panel title='Kostoja'>
                    <Box className='flex flex-col gap-3'>
                      <Fact label='Çmimi i dakorduar'>
                        {trip.priceCents !== null
                          ? formatEuro(trip.priceCents)
                          : '—'}
                      </Fact>
                      {!!trip.extraCents && (
                        <Fact label='Shtesë'>
                          {formatEuro(trip.extraCents)} · {trip.extraReason}
                        </Fact>
                      )}
                      <Fact label='Fatura e transportuesit'>
                        {trip.bill
                          ? `${trip.bill.number} · ${formatEuro(trip.bill.netCents)} pa TVSH`
                          : trip.carrier
                            ? 'Ende pa u përputhur'
                            : 'Automjet i ACE-s'}
                      </Fact>
                    </Box>
                  </Panel>
                )}

                {(trip.issue || trip.claim) && (
                  <Panel title='Problemi'>
                    {trip.issue && (
                      <Text className='text-sm'>{trip.issue.title}</Text>
                    )}
                    {trip.claim && (
                      <Text className='mt-2 text-sm text-secondary'>
                        Ankesa për {trip.carrier}:{' '}
                        {trip.claim.status === 'HAPUR'
                          ? 'e hapur'
                          : `e mbyllur · ${trip.claim.resolution ?? ''}`}
                      </Text>
                    )}
                  </Panel>
                )}
              </Box>
            </Box>

            <BounceModal
              trip={bouncing ? trip : null}
              seeCost={trip.can.seeCost}
              onClose={() => setBouncing(false)}
            />
            <RescheduleModal
              trip={moving ? trip : null}
              today={trip.today}
              onClose={() => setMoving(false)}
            />
            <CloseTripModal
              trip={closing ? trip : null}
              onClose={() => setClosing(false)}
            />
            <SettleMissingModal
              line={missing}
              onClose={() => setMissing(null)}
            />
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default TripPage;
