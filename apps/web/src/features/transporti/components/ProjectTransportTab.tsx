import {
  Badge,
  Box,
  Button,
  Table,
  Text,
  Textarea,
  Tooltip,
} from '@mantine/core';
import {
  IconArrowBackUp,
  IconBuildingWarehouse,
  IconInfoCircle,
  IconPencil,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Callout,
  FormModal,
  LoadState,
  Panel,
  StatusPill,
  TabActions,
} from '@/components/common';
import { formatQuantity, formatWeekdayDate } from '@/utils';
import type { StockUnit } from '@/interfaces';
import useNotification from '@/hooks/useNotification';
import type { ProjectTransport, TripView } from '../api/transporti';
import {
  useAddToRequest,
  useCancelRequest,
  useCancelTrip,
  useCloseClaim,
  useProjectTransport,
  useReady,
  useTransportCatalog,
  useTransportiMe,
} from '../queries';
import {
  loadPath,
  planPath,
  receivePath,
  requestPath,
  returnPath,
  tripPath,
} from '../routes';
import {
  formatEuro,
  formatWeight,
  type Packing,
} from '../shared/transporti-load';
import {
  BOUNCED_LOOK,
  customsLook,
  dayTitle,
  receiptLook,
  driverMessage,
  HELD_LOOK,
  KIND_LABEL,
  LATE_LOOK,
  loadText,
  MATERIAL_LOOKS,
  piecesAndPallets,
  TRIP_LOOKS,
  TRUCK_ACCESS,
  UNLOADING,
  WAITING_LOOK,
  windowText,
} from '../text';
import CloseTripModal from './CloseTripModal';
import SettleMissingModal, { type MissingLine } from './SettleMissingModal';
import SiteModal from './SiteModal';

/** One reason: cancelling a request or a trip, closing a claim. */
const ReasonModal = ({
  title,
  label,
  submitLabel = 'Anulo',
  danger = true,
  opened,
  loading,
  onClose,
  onSubmit,
}: {
  title: string;
  label: string;
  submitLabel?: string;
  danger?: boolean;
  opened: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) => {
  const [reason, setReason] = useState('');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(reason.trim());
  };
  return (
    <FormModal
      opened={opened}
      onClose={() => {
        setReason('');
        onClose();
      }}
      title={title}
      submitLabel={submitLabel}
      submitColor={danger ? 'danger' : undefined}
      onSubmit={submit}
      loading={loading}
      disabled={reason.trim().length < 3}
    >
      <Textarea
        label={label}
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        autosize
        minRows={2}
        required
      />
    </FormModal>
  );
};

/** A quantity cell: pieces, and under it the pallets they take. */
const Qty = ({
  n,
  unit,
  packing,
}: {
  n: number | null;
  unit: StockUnit;
  packing: Packing;
}) => {
  if (n === null || n === 0) return <span className='text-tertiary'>—</span>;
  const [pieces, pallets] = piecesAndPallets(n, unit, packing).split(' · ');
  return (
    <>
      {pieces}
      {pallets && (
        <span className='block text-xs text-secondary'>{pallets}</span>
      )}
    </>
  );
};

/** A small number on top: label, big value, the line under it. */
/** One cell of the numbers strip: label, value, a short note under it. */
const Tile = ({
  label,
  value,
  note,
  alarm,
}: {
  label: string;
  value: string;
  note?: string | null;
  alarm?: boolean;
}) => (
  <Box
    className={`min-w-0 px-4 py-3 ${alarm ? 'bg-warning-soft' : 'bg-surface'}`}
  >
    <Text className='flex items-center gap-1.5 text-[13px] text-secondary'>
      {alarm && (
        <span
          aria-hidden
          className='h-1.5 w-1.5 shrink-0 rounded-full bg-warning-solid'
        />
      )}
      {label}
    </Text>
    <Text className='truncate text-lg font-bold tabular-nums text-default'>
      {value}
    </Text>
    {note && (
      <Text className='truncate text-xs text-secondary' title={note}>
        {note}
      </Text>
    )}
  </Box>
);

/** Damaged or missing pieces that still have to come: «Shto X te KR-…». */
const Shortages = ({ tab }: { tab: ProjectTransport }) => {
  const add = useAddToRequest();
  const navigate = useNavigate();
  const rows = tab.material.filter(
    (m) => (m.damaged > 0 || m.missing > 0) && (m.toSend ?? 0) > 0,
  );
  if (!rows.length || !tab.can.ask) return null;
  return (
    <Box className='mt-3 flex flex-col gap-2'>
      {rows.map((m) => {
        const trips = [
          ...new Set(
            tab.problems
              .filter((p) => p.lines.some((l) => l.product.id === m.product.id))
              .map((p) => p.trip.number),
          ),
        ].join(', ');
        const lost = [
          m.damaged > 0 && `${m.damaged} u dëmtuan`,
          m.missing > 0 && `${m.missing} mungojnë`,
        ]
          .filter(Boolean)
          .join(' dhe ');
        const open = tab.requests.find(
          (r) =>
            r.kind !== 'KTHIM' &&
            r.lines.some((l) => l.product.id === m.product.id),
        );
        const need = m.toSend ?? 0;
        const label = formatQuantity(need, m.product.unit);
        return (
          <Callout
            key={m.product.id}
            tone='danger'
            action={
              open ? (
                <Button
                  size='xs'
                  loading={add.isPending}
                  onClick={() =>
                    add.mutate({
                      id: open.id,
                      productId: m.product.id,
                      quantity: need,
                    })
                  }
                >
                  Shto {label} te {open.number}
                </Button>
              ) : (
                <Button
                  size='xs'
                  disabled={!tab.site}
                  onClick={() => void navigate(requestPath(tab.project.id))}
                >
                  Kërko {label}
                </Button>
              )
            }
          >
            {m.product.name}: {lost}
            {trips ? ` te dërgesa ${trips}` : ''}.{' '}
            {open ? `Edhe pas ${open.number}, ` : ''}projektit i mungojnë{' '}
            {label}.
          </Callout>
        );
      })}
    </Box>
  );
};

/** The trip's actions under its row (opened by a tap). */
const TripDetail = ({
  trip,
  tab,
  meId,
  onClose,
}: {
  trip: TripView;
  tab: ProjectTransport;
  meId: number;
  onClose: (t: TripView) => void;
}) => {
  const [cancelling, setCancelling] = useState(false);
  const ready = useReady();
  const cancel = useCancelTrip();
  const notify = useNotification();
  const receiver = trip.receivers.some((r) => r.id === meId);
  const done = trip.status === 'DOREZUAR';
  return (
    <Box className='flex flex-col gap-2 rounded-lg bg-surface-muted p-3 text-xs text-secondary'>
      {[...trip.lines, ...trip.returnLines].map((l) => (
        <Text key={l.id} className='text-xs'>
          {trip.returnLines.includes(l) ? 'Kthim · ' : ''}
          {l.product.name}: {formatQuantity(l.quantity, l.product.unit)}
          {l.received !== null &&
            ` · pranuar ${l.received}${l.damaged ? `, ${l.damaged} të dëmtuara` : ''}`}
          {l.loaded !== null &&
            l.received !== null &&
            l.loaded > l.received &&
            ` · mungojnë ${l.loaded - l.received}`}
        </Text>
      ))}
      <Box className='flex flex-wrap gap-2'>
        <Button
          size='compact-xs'
          variant='light'
          component={Link}
          to={tripPath(trip.id)}
        >
          Hap transportin: foto, nënshkrimet, fletëdërgesa
        </Button>
      </Box>
      {trip.customsRelease?.dud && (
        <Text className='text-xs'>DUD {trip.customsRelease.dud}</Text>
      )}
      {trip.craneFrom && trip.craneTo && (
        <Text className='text-xs'>
          Vinçi në objekt {trip.craneFrom}–{trip.craneTo}
        </Text>
      )}
      <Text className='text-xs'>
        {trip.deliveryNote} · planifikoi {trip.plannedBy.fullName}
        {trip.readyBy &&
          ` · gati: ${trip.readyBy.fullName}${trip.readyNote ? ` (${trip.readyNote})` : ''}`}
        {trip.loadedBy && ` · ngarkoi ${trip.loadedBy.fullName}`}
        {trip.driverName && ` · shoferi ${trip.driverName}`}
        {trip.plate && ` · ${trip.plate}`}
        {trip.receivedBy && ` · pranoi ${trip.receivedBy.fullName}`}
        {trip.photoCount ? ` · ${trip.photoCount} foto` : ''}
      </Text>
      {trip.receiptNote && (
        <Text className='text-xs text-danger-fg'>“{trip.receiptNote}”</Text>
      )}
      {trip.extraReason && (
        <Text className='text-xs'>Shtesa: {trip.extraReason}</Text>
      )}
      <Box className='flex flex-wrap gap-2'>
        {trip.status === 'PLANIFIKUAR' &&
          !trip.readyAt &&
          trip.kind !== 'KTHIM' &&
          (receiver || tab.can.plan) && (
            <Button
              size='xs'
              variant='light'
              loading={ready.isPending}
              onClick={() =>
                ready.mutate({
                  id: trip.id,
                  note: receiver ? null : 'Konfirmuar me telefon nga Besi',
                })
              }
            >
              {receiver ? 'Gati për pranim' : 'Shëno «gati» (pas telefonatës)'}
            </Button>
          )}
        {trip.status === 'PLANIFIKUAR' && (
          <Button size='xs' component={Link} to={loadPath(trip.id)}>
            Ngarkimi
          </Button>
        )}
        {(trip.status === 'NE_RRUGE' ||
          trip.status === 'DOREZUAR' ||
          trip.status === 'MBYLLUR') && (
          <Button
            size='xs'
            variant={trip.status === 'NE_RRUGE' ? 'filled' : 'light'}
            component={Link}
            to={receivePath(trip.id)}
          >
            {trip.status === 'NE_RRUGE' ? 'Pranimi' : 'Fotot dhe nënshkrimet'}
          </Button>
        )}
        {done && trip.returnWaiting && tab.can.load && (
          <Button size='xs' component={Link} to={receivePath(trip.id)}>
            Prano kthimin
          </Button>
        )}
        {done && tab.can.seeCost && tab.can.plan && (
          <Button size='xs' variant='light' onClick={() => onClose(trip)}>
            Mbyll
          </Button>
        )}
        {tab.can.plan && trip.status === 'PLANIFIKUAR' && (
          <Button
            size='xs'
            variant='subtle'
            onClick={() =>
              void navigator.clipboard
                .writeText(driverMessage(trip))
                .then(() => notify.success('Mesazhi për shoferin u kopjua.'))
            }
          >
            Kopjo mesazhin për shoferin
          </Button>
        )}
        {trip.status === 'PLANIFIKUAR' && tab.can.plan && (
          <Button
            size='xs'
            variant='subtle'
            color='danger'
            onClick={() => setCancelling(true)}
          >
            Anulo
          </Button>
        )}
      </Box>
      <ReasonModal
        title={`Anulo ${trip.number}`}
        label='Pse anulohet? Kërkesat presin një plan të ri.'
        opened={cancelling}
        loading={cancel.isPending}
        onClose={() => setCancelling(false)}
        onSubmit={(reason) =>
          cancel.mutate(
            { id: trip.id, reason },
            { onSuccess: () => setCancelling(false) },
          )
        }
      />
    </Box>
  );
};

const tripFrom = (t: TripView, project: string) =>
  t.kind === 'DIREKT_NGA_DOGANA'
    ? 'Dogana'
    : t.kind === 'KTHIM'
      ? project
      : (t.from?.name ?? 'Depo');
const tripTo = (t: TripView) =>
  t.kind === 'KTHIM' ? (t.to?.name ?? 'Depo') : 'objekt';
const tripWhat = (t: TripView) =>
  t.lines
    .map((l) => `${l.quantity.toLocaleString('de-DE')} ${l.product.name}`)
    .join(', ');

/** «Dërgesat dhe kthimet»: every trip, newest first; a tap opens it. */
const Trips = ({ tab, meId }: { tab: ProjectTransport; meId: number }) => {
  const [open, setOpen] = useState<number | null>(null);
  const [closing, setClosing] = useState<TripView | null>(null);
  const seeCost = tab.can.seeCost;
  return (
    <Panel
      title='Dërgesat dhe kthimet'
      description='Çdo udhëtim i këtij projekti, më i riu sipër. Prek një rresht për fotot, nënshkrimet dhe fletëdërgesën.'
      compact
    >
      {tab.trips.length === 0 ? (
        <Text className='text-sm text-secondary'>
          Ende asnjë transport për këtë projekt.
        </Text>
      ) : (
        <Table.ScrollContainer minWidth={720}>
          <Table verticalSpacing='xs' highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nr.</Table.Th>
                <Table.Th>Dita</Table.Th>
                <Table.Th>Nga, ku</Table.Th>
                <Table.Th>Ngarkesa</Table.Th>
                <Table.Th>Automjeti</Table.Th>
                <Table.Th>Gjendja</Table.Th>
                {seeCost && <Table.Th className='text-right'>Kostoja</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tab.trips.map((t) => {
                const today = t.day === tab.today;
                return [
                  <Table.Tr
                    key={t.id}
                    className='cursor-pointer'
                    onClick={() => setOpen((v) => (v === t.id ? null : t.id))}
                    aria-expanded={open === t.id}
                  >
                    <Table.Td className='whitespace-nowrap text-sm font-semibold'>
                      {t.number}
                      {t.kind === 'KTHIM' && (
                        <Text className='text-xs font-normal text-secondary'>
                          kthim
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td className='whitespace-nowrap text-sm'>
                      {today
                        ? 'sot'
                        : (formatWeekdayDate(t.day).split(',')[1]?.trim() ??
                          t.day)}
                      {(today || t.status === 'PLANIFIKUAR') && (
                        <Text className='text-xs text-secondary'>
                          {windowText(t)}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td className='text-sm'>
                      {tripFrom(t, tab.project.title)}
                      <Text className='text-xs text-secondary'>
                        → {tripTo(t)}
                      </Text>
                    </Table.Td>
                    <Table.Td className='text-sm'>
                      {tripWhat(t)}
                      <Text className='text-xs text-secondary'>
                        {loadText(t.load, formatWeight)}
                        {t.returnLines.length ? ' · me kthim' : ''}
                      </Text>
                    </Table.Td>
                    <Table.Td className='text-sm'>
                      {t.carrier ? `${t.carrier} · ${t.vehicle}` : t.vehicle}
                    </Table.Td>
                    <Table.Td>
                      <Box className='flex flex-wrap gap-1'>
                        {t.waitsCustoms ? (
                          <StatusPill
                            look={customsLook(
                              t.customsRelease?.waitingSince,
                              tab.today,
                            )}
                            size='sm'
                          />
                        ) : t.receipt === 'ME_VEREJTJE' ? (
                          <StatusPill look={receiptLook(t)} size='sm' />
                        ) : (
                          <StatusPill look={TRIP_LOOKS[t.status]} size='sm' />
                        )}
                        {t.held && <StatusPill look={HELD_LOOK} size='sm' />}
                        {t.bounced && (
                          <StatusPill look={BOUNCED_LOOK} size='sm' />
                        )}
                        {t.late && <StatusPill look={LATE_LOOK} size='sm' />}
                        {t.returnWaiting && (
                          <Badge size='sm' variant='light' color='warning'>
                            Kthimi pret
                          </Badge>
                        )}
                      </Box>
                    </Table.Td>
                    {seeCost && (
                      <Table.Td className='whitespace-nowrap text-right text-sm'>
                        {t.priceCents !== null ? (
                          <>
                            <span className='font-semibold'>
                              {formatEuro(t.priceCents + (t.extraCents ?? 0))}
                            </span>
                            {!!t.extraCents && (
                              <Text className='text-xs text-secondary'>
                                {formatEuro(t.priceCents)} +{' '}
                                {formatEuro(t.extraCents)}
                                {t.extraReason ? ` ${t.extraReason}` : ''}
                              </Text>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </Table.Td>
                    )}
                  </Table.Tr>,
                  open === t.id && (
                    <Table.Tr key={`${t.id}-open`}>
                      <Table.Td colSpan={seeCost ? 7 : 6}>
                        <TripDetail
                          trip={t}
                          tab={tab}
                          meId={meId}
                          onClose={setClosing}
                        />
                      </Table.Td>
                    </Table.Tr>
                  ),
                ];
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {tab.cancelledTrips > 0 && (
        <Text className='mt-2 text-xs text-secondary'>
          Edhe {tab.cancelledTrips} të anuluara.
        </Text>
      )}
      <CloseTripModal trip={closing} onClose={() => setClosing(null)} />
    </Panel>
  );
};

/** «Fletëdërgesat»: one per trip, with both signatures. */
const DeliveryNotes = ({ trips }: { trips: TripView[] }) => {
  const [all, setAll] = useState(false);
  const signed = trips.filter(
    (t) => t.status !== 'ANULUAR' && (t.driverSigned || t.receiverSigned),
  );
  if (!signed.length) return null;
  const shown = all ? signed : signed.slice(0, 3);
  const state = (t: TripView) =>
    t.receiverSigned
      ? t.receipt === 'ME_VEREJTJE'
        ? { text: 'Nënshkruar me vërejtje', tone: 'text-danger-fg' }
        : { text: 'Nënshkruar', tone: 'text-success-fg' }
      : { text: 'Nënshkroi shoferi, pret pranimin', tone: 'text-secondary' };
  return (
    <Panel
      title='Fletëdërgesat'
      description='Një për çdo udhëtim, me nënshkrimin e shoferit dhe të pranuesit.'
      compact
    >
      <Box component='ul' className='divide-y divide-line'>
        {shown.map((t) => {
          const s = state(t);
          return (
            <Box
              component='li'
              key={t.id}
              className='flex items-center justify-between gap-2 py-2'
            >
              <Box className='min-w-0'>
                <Text
                  component={Link}
                  to={receivePath(t.id)}
                  className='text-sm font-semibold text-default hover:underline'
                >
                  {t.deliveryNote} · {t.number}
                </Text>
                <Text className='text-xs text-secondary'>
                  {formatWeekdayDate(t.day).split(',')[1]?.trim() ?? t.day} ·{' '}
                  {t.lines.map((l) => l.product.name).join(', ')}
                </Text>
              </Box>
              <Text className={`shrink-0 text-xs font-medium ${s.tone}`}>
                {s.text}
              </Text>
            </Box>
          );
        })}
      </Box>
      {signed.length > 3 && (
        <Button
          size='compact-xs'
          variant='subtle'
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Më pak' : `Edhe ${signed.length - 3} fletëdërgesa`}
        </Button>
      )}
      <Text className='mt-1 text-xs text-secondary'>
        Të gjitha janë te Dokumentet e projektit.
      </Text>
    </Panel>
  );
};

const Line = ({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) => (
  <Box className='flex justify-between gap-3 border-t border-line py-2 text-sm first:border-0'>
    <Text className='text-sm text-secondary'>{label}</Text>
    <Text
      className={`text-right text-sm ${strong ? 'font-bold text-default' : 'text-default'}`}
    >
      {value}
    </Text>
  </Box>
);

/** «Kostoja e transportit»: budget from the offer, spent, by vehicle. */
export const TransportCostPanel = ({ tab }: { tab: ProjectTransport }) => {
  const c = tab.cost;
  if (!c) return null;
  return (
    <Panel
      title='Kostoja e transportit'
      description='Buxheti vjen nga rreshti i transportit në ofertë.'
      compact
    >
      <Line
        label='Buxheti'
        value={
          c.budgetCents !== null
            ? formatEuro(c.budgetCents)
            : 'Oferta s’ka rresht transporti'
        }
      />
      <Line
        label='E shpenzuar dhe e planifikuar'
        value={`${formatEuro(c.spentCents)} · ${c.trips} ${c.trips === 1 ? 'udhëtim' : 'udhëtime'}`}
      />
      {c.leftCents !== null && (
        <Line
          label='Mbetet'
          value={
            c.forecast?.afterCents != null
              ? `${formatEuro(c.leftCents)} · pas ${c.forecast.requests
                  .filter((r) => r.cents !== null)
                  .map((r) => r.number)
                  .join(', ')} rreth ${formatEuro(c.forecast.afterCents)}`
              : formatEuro(c.leftCents)
          }
          strong
        />
      )}
      {c.forecast && c.forecast.requests.length > 0 && (
        <Text className='mt-1 text-xs text-secondary'>
          Kërkesat e hapura:{' '}
          {c.forecast.requests
            .map(
              (r) =>
                `${r.number} ${r.cents !== null ? `rreth ${formatEuro(r.cents)}` : 'pa çmim'}${r.vehicle ? ` (${r.vehicle})` : ''}`,
            )
            .join('; ')}
          .
        </Text>
      )}
      {c.byVehicle.length > 0 && (
        <>
          <Text className='mt-3 text-xs font-semibold uppercase tracking-wide text-secondary'>
            Sipas llojit të automjetit
          </Text>
          {c.byVehicle.map((v) => (
            <Line
              key={v.name}
              label={`${v.name} · ${v.trips} ${v.trips === 1 ? 'udhëtim' : 'udhëtime'}`}
              value={formatEuro(v.cents)}
            />
          ))}
        </>
      )}
      {c.extras.length > 0 && (
        <Text className='mt-2 text-xs text-secondary'>
          Shtesa:{' '}
          {c.extras
            .map(
              (e) =>
                `${formatEuro(e.cents)} te ${e.number}${e.reason ? ` (${e.reason})` : ''}`,
            )
            .join('; ')}
          .
        </Text>
      )}
      <Text className='mt-2 text-xs text-secondary'>
        Çmimet i shohin pronarët, Besi dhe financat.
      </Text>
    </Panel>
  );
};

/** «Problemet»: damage and shortage at receipt, the claim with the carrier. */
const Problems = ({ tab }: { tab: ProjectTransport }) => {
  const closeClaim = useCloseClaim();
  const [closing, setClosing] = useState<number | null>(null);
  const [settling, setSettling] = useState<MissingLine | null>(null);
  if (!tab.problems.length) return null;
  return (
    <Panel title='Problemet' compact>
      <Box component='ul' className='flex flex-col gap-3'>
        {tab.problems.map((p) => (
          <Box
            component='li'
            key={p.trip.id}
            className='rounded-lg border border-line p-3'
          >
            <Text className='text-sm text-default'>
              <strong>
                {p.trip.number} ·{' '}
                {formatWeekdayDate(p.trip.day).split(',')[1]?.trim()}:
              </strong>{' '}
              {p.lines
                .map((l) =>
                  [
                    l.damaged
                      ? `${l.damaged} ${l.product.name} të dëmtuara`
                      : null,
                    l.missing
                      ? `${l.missing} ${l.product.name} mungojnë`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(', '),
                )
                .filter(Boolean)
                .join('; ')}
              .{p.note ? ` “${p.note}”` : ''}
              {p.photoCount
                ? ` Fotot (${p.photoCount}) dhe fletëdërgesa me vërejtje janë bashkangjitur.`
                : ''}
            </Text>
            <Box className='mt-2 flex flex-wrap items-center gap-2'>
              {p.lines
                .filter((l) => l.missing > 0)
                .map((l) =>
                  l.missingOutcome ? (
                    <Badge key={l.lineId} color='neutral' variant='light'>
                      {l.missing} {l.product.name}:{' '}
                      {l.missingOutcome === 'ARRITEN' ? 'arritën' : 'humbën'}
                    </Badge>
                  ) : tab.can.plan ? (
                    <Button
                      key={l.lineId}
                      size='compact-xs'
                      variant='light'
                      color='warning'
                      onClick={() =>
                        setSettling({
                          lineId: l.lineId,
                          tripNumber: p.trip.number,
                          productName: l.product.name,
                          missing: l.missing,
                        })
                      }
                    >
                      {l.missing} {l.product.name} në rrugë · vendos
                    </Button>
                  ) : (
                    <Badge key={l.lineId} color='warning' variant='light'>
                      {l.missing} {l.product.name} ende në rrugë
                    </Badge>
                  ),
                )}
              <Button
                size='compact-xs'
                variant='subtle'
                component={Link}
                to={tripPath(p.trip.id)}
              >
                Hap {p.trip.number}
              </Button>
              {p.claim?.status === 'HAPUR' && (
                <Badge color='danger' variant='light'>
                  Ankesë e hapur te {p.carrier} · {p.claim.days}{' '}
                  {p.claim.days === 1 ? 'ditë' : 'ditë'}
                </Badge>
              )}
              {p.claim?.status === 'MBYLLUR' && (
                <Badge color='neutral' variant='light'>
                  Ankesa u mbyll
                  {p.claim.resolution ? `: ${p.claim.resolution}` : ''}
                </Badge>
              )}
              {p.issue && (
                <Button
                  size='xs'
                  variant='light'
                  component={Link}
                  to={`/projects/${tab.project.id}?tab=issues`}
                >
                  Hap problemin
                </Button>
              )}
              <Button
                size='xs'
                variant='subtle'
                component={Link}
                to={receivePath(p.trip.id)}
              >
                Fotot
              </Button>
              {p.claim?.status === 'HAPUR' && tab.can.plan && (
                <Button
                  size='xs'
                  variant='subtle'
                  onClick={() => setClosing(p.trip.id)}
                >
                  Mbyll ankesën
                </Button>
              )}
            </Box>
          </Box>
        ))}
      </Box>
      <ReasonModal
        title='Mbyll ankesën'
        label='Si u zgjidh? (p.sh. transportuesi pagoi 4 panele)'
        submitLabel='Mbyll ankesën'
        danger={false}
        opened={closing !== null}
        loading={closeClaim.isPending}
        onClose={() => setClosing(null)}
        onSubmit={(resolution) =>
          closing !== null &&
          closeClaim.mutate(
            { id: closing, resolution },
            { onSuccess: () => setClosing(null) },
          )
        }
      />
      <SettleMissingModal line={settling} onClose={() => setSettling(null)} />
    </Panel>
  );
};

/**
 * The project's tab «Transporti» (the Projekti board): what to do now; four
 * numbers (panels on site, today, open requests, cost); the material
 * (needed / on site / coming / to send); every trip and return with its
 * cost; the open requests; how the site receives; the delivery notes; the
 * cost against the offer; the problems and the carrier's claim.
 */
const ProjectTransportTab = ({ projectId }: { projectId: number }) => {
  const { me } = useTransportiMe();
  const navigate = useNavigate();
  const query = useProjectTransport(projectId);
  const tab = query.data;
  const [editingSite, setEditingSite] = useState(false);
  const [cancelling, setCancelling] = useState<number | null>(null);
  const cancelRequest = useCancelRequest();
  const people = useTransportCatalog(projectId, editingSite);

  return (
    <LoadState
      loading={query.isLoading}
      error={query.isError ? 'Transporti i projektit nuk u ngarkua.' : null}
      empty={null}
      rows={5}
    >
      {tab && (
        <Box className='flex flex-col gap-4'>
          {tab.can.ask && (
            // On the project's tab bar, right of the tabs.
            <TabActions>
              <Button
                variant='default'
                leftSection={<IconArrowBackUp size={16} aria-hidden />}
                onClick={() => void navigate(returnPath(projectId))}
              >
                Kthe material
              </Button>
              {tab.site ? (
                <Button
                  leftSection={<IconTruckDelivery size={16} aria-hidden />}
                  onClick={() => void navigate(requestPath(projectId))}
                >
                  Kërko transport
                </Button>
              ) : tab.can.editSite ? (
                // No truck before the site is described: the main button
                // is that step, not a greyed-out "Kërko transport".
                <Button
                  leftSection={<IconPencil size={16} aria-hidden />}
                  onClick={() => setEditingSite(true)}
                >
                  Plotëso objektin
                </Button>
              ) : (
                <Tooltip
                  label='Kërkesa hapet pasi të plotësohet objekti: si pranohet materiali.'
                  multiline
                  w={260}
                  withArrow
                  position='bottom-end'
                >
                  {/* A disabled button gets no hover: the span carries it. */}
                  <span tabIndex={0} className='inline-flex rounded-[14px]'>
                    <Button
                      disabled
                      leftSection={<IconTruckDelivery size={16} aria-hidden />}
                      className='pointer-events-none'
                    >
                      Kërko transport
                    </Button>
                  </span>
                </Tooltip>
              )}
            </TabActions>
          )}

          {/* What to do now, in one tinted line. */}
          {tab.now && (
            <Box
              role='status'
              className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-3.5 py-2.5 text-sm ring-1 ${
                tab.site
                  ? 'bg-info-soft text-info-fg ring-info-line'
                  : 'bg-warning-soft text-warning-fg ring-warning-line'
              }`}
            >
              <Text className='min-w-0 flex-1 text-sm leading-snug'>
                <IconInfoCircle
                  size={16}
                  aria-hidden
                  className='-mt-0.5 mr-1.5 inline-block align-middle'
                />
                <b className='font-semibold'>Hapi tani:</b>{' '}
                <span className='text-default'>{tab.now}</span>
              </Text>
              {/* On the tab bar already when this login may ask. */}
              {!tab.site && tab.can.editSite && !tab.can.ask && (
                <Button size='xs' onClick={() => setEditingSite(true)}>
                  Plotëso objektin
                </Button>
              )}
            </Box>
          )}

          {/* The four numbers as one strip, the cells parted by thin lines. */}
          <Box
            className={`grid grid-cols-2 gap-px overflow-hidden rounded-card bg-line shadow-card dark:ring-1 dark:ring-line ${tab.numbers.cost ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}
          >
            <Tile
              label='Panele në objekt'
              value={
                tab.numbers.panels
                  ? `${tab.numbers.panels.onSite.toLocaleString('de-DE')} nga ${tab.numbers.panels.needed.toLocaleString('de-DE')}`
                  : '—'
              }
              note={
                tab.numbers.panels
                  ? `${tab.numbers.panels.pallets} nga ${tab.numbers.panels.palletsNeeded} paleta${tab.mountedPanels ? ` · ${tab.mountedPanels.toLocaleString('de-DE')} të montuara` : ''}`
                  : 'Projekti s’ka panele në listë'
              }
            />
            <Tile
              label='Sot'
              value={
                tab.numbers.today[0]
                  ? `${tab.numbers.today[0].number} · ${tab.numbers.today[0].windowFrom}`
                  : '—'
              }
              note={
                tab.numbers.today[0]
                  ? `${tab.numbers.today[0].vehicle} · ${tab.numbers.today[0].what}${tab.numbers.today.length > 1 ? ` · edhe ${tab.numbers.today.length - 1}` : ''}`
                  : 'Asnjë transport sot'
              }
            />
            <Tile
              label='Kërkesa të hapura'
              value={String(tab.numbers.openRequests)}
              note={tab.numbers.openRequestWords.join(' · ') || null}
              alarm={tab.numbers.openRequests > 0}
            />
            {tab.numbers.cost && (
              <Tile
                label='Kostoja e transportit'
                value={`${formatEuro(tab.numbers.cost.spentCents)}${tab.numbers.cost.budgetCents !== null ? ` nga ${formatEuro(tab.numbers.cost.budgetCents)}` : ''}`}
                note={
                  [
                    tab.numbers.cost.leftCents !== null
                      ? `mbeten ${formatEuro(tab.numbers.cost.leftCents)}`
                      : null,
                    tab.numbers.cost.extras
                      ? `${tab.numbers.cost.extras} ${tab.numbers.cost.extras === 1 ? 'shtesë' : 'shtesa'} prej ${formatEuro(tab.numbers.cost.extraCents)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || null
                }
                alarm={
                  tab.numbers.cost.leftCents !== null &&
                  tab.numbers.cost.leftCents < 0
                }
              />
            )}
          </Box>

          <Box className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]'>
            <Box className='flex min-w-0 flex-col gap-4'>
              <Panel
                title='Materiali: sa duhet dhe sa ka mbërritur'
                description='Lista vjen nga skeda Materiali. Këtu shihet çka është në objekt, çka vjen dhe çka duhet dërguar ende.'
                compact
              >
                {tab.material.length === 0 ? (
                  <Text className='text-sm text-secondary'>
                    Projekti ende nuk ka material në listë.
                  </Text>
                ) : (
                  <Table.ScrollContainer minWidth={620}>
                    <Table verticalSpacing='xs'>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Materiali</Table.Th>
                          <Table.Th className='text-right'>Duhen</Table.Th>
                          <Table.Th className='text-right'>Në objekt</Table.Th>
                          <Table.Th className='text-right'>Vjen</Table.Th>
                          <Table.Th className='text-right'>
                            Për t’u dërguar
                          </Table.Th>
                          <Table.Th>Gjendja</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {tab.material.map((m) => (
                          <Table.Tr key={m.product.id}>
                            <Table.Td>
                              <Text className='text-sm font-semibold text-default'>
                                {m.product.name}
                              </Text>
                              {m.product.packing.piecesPerPallet && (
                                <Text className='text-xs text-secondary'>
                                  {m.product.packing.piecesPerPallet} për paletë
                                </Text>
                              )}
                            </Table.Td>
                            <Table.Td className='text-right text-sm'>
                              <Qty
                                n={m.needed}
                                unit={m.product.unit}
                                packing={m.product.packing}
                              />
                            </Table.Td>
                            <Table.Td className='text-right text-sm'>
                              <Qty
                                n={m.onSite}
                                unit={m.product.unit}
                                packing={m.product.packing}
                              />
                              {m.damaged > 0 && (
                                <span className='block text-xs text-danger-fg'>
                                  {m.damaged} të dëmtuara
                                </span>
                              )}
                            </Table.Td>
                            <Table.Td className='text-right text-sm'>
                              {m.onRoad > 0 ? (
                                <>
                                  {formatQuantity(m.onRoad, m.product.unit)}
                                  <span className='block text-xs text-secondary'>
                                    {m.comingToday ? 'sot ' : ''}
                                    {m.onRoadTrips.join(', ')}
                                  </span>
                                </>
                              ) : (
                                <span className='text-tertiary'>—</span>
                              )}
                            </Table.Td>
                            <Table.Td className='text-right text-sm'>
                              {/* Projekti board: an asked, unplanned amount
                                  stays here, "KR-118 · Pret planin". */}
                              <Qty
                                n={
                                  m.toSend === null
                                    ? m.asked || null
                                    : m.toSend + m.asked
                                }
                                unit={m.product.unit}
                                packing={m.product.packing}
                              />
                              {m.askedIn.length > 0 && (
                                <span className='block text-xs text-secondary'>
                                  {m.askedIn.join(', ')} · Pret planin
                                </span>
                              )}
                            </Table.Td>
                            <Table.Td>
                              <StatusPill
                                look={MATERIAL_LOOKS[m.state]}
                                size='sm'
                              />
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </Table.ScrollContainer>
                )}
                <Shortages tab={tab} />
              </Panel>

              <Trips tab={tab} meId={me.user.id} />

              {tab.requests.length > 0 && (
                <Panel
                  title='Kërkesat e hapura'
                  description='Kërkesat që ende nuk janë bërë udhëtim.'
                  compact
                >
                  <Box component='ul' className='divide-y divide-line'>
                    {tab.requests.map((r) => (
                      <Box
                        component='li'
                        key={r.id}
                        className='flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between'
                      >
                        <Box className='min-w-0'>
                          <Text className='text-sm font-semibold text-default'>
                            {r.number} ·{' '}
                            {r.kind === 'KTHIM'
                              ? KIND_LABEL.KTHIM
                              : `${r.kind === 'DIREKT_NGA_DOGANA' ? 'Dogana' : (r.from?.name ?? 'Depo')} → objekt`}
                          </Text>
                          <Text className='text-sm text-default'>
                            {r.kind === 'KTHIM' ? 'Kthim: ' : ''}
                            {[
                              r.emptyPallets
                                ? `${r.emptyPallets} paleta bosh`
                                : null,
                              ...r.lines.map(
                                (l) =>
                                  `${formatQuantity(l.quantity, l.product.unit)} ${l.product.name}${l.condition === 'DEMTUAR' ? ' të dëmtuara' : ''}`,
                              ),
                            ]
                              .filter(Boolean)
                              .join(', ')}
                            {r.kind !== 'KTHIM' &&
                              ` · ${loadText(r.load, formatWeight)}`}
                          </Text>
                          <Text className='text-xs text-secondary'>
                            {[
                              r.neededBy
                                ? `Duhet deri ${dayTitle(r.neededBy)}`
                                : 'Pa afat',
                              r.phase ? `për fazën ${r.phase.nr}` : null,
                              `kërkuar nga ${r.requestedBy.fullName}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </Box>
                        <Box className='flex flex-wrap items-center gap-2'>
                          {r.joinsWith ? (
                            <Badge variant='light' color='info'>
                              Bashkohet me {r.joinsWith}
                            </Badge>
                          ) : r.customsRelease && !r.customsRelease.cleared ? (
                            <StatusPill
                              look={customsLook(
                                r.customsRelease.waitingSince,
                                tab.today,
                              )}
                              size='sm'
                            />
                          ) : (
                            <StatusPill look={WAITING_LOOK} size='sm' />
                          )}
                          {tab.can.plan && (
                            <Button
                              size='xs'
                              component={Link}
                              to={planPath(r.id)}
                            >
                              Planifiko
                            </Button>
                          )}
                          {(tab.can.plan ||
                            r.requestedBy.id === me.user.id) && (
                            <Button
                              size='xs'
                              variant='subtle'
                              color='danger'
                              onClick={() => setCancelling(r.id)}
                            >
                              Anulo
                            </Button>
                          )}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </Panel>
              )}
            </Box>

            <Box className='flex min-w-0 flex-col gap-4'>
              <Panel
                title='Objekti: si pranohet materiali'
                description='Plotësohet një herë për projektin. Çdo kërkesë i merr nga këtu, prandaj kërkesa bëhet për një minutë.'
                compact
                action={
                  tab.can.editSite && (
                    <Button
                      size='xs'
                      variant='light'
                      leftSection={<IconPencil size={14} aria-hidden />}
                      onClick={() => setEditingSite(true)}
                    >
                      {tab.site ? 'Ndrysho' : 'Plotëso'}
                    </Button>
                  )
                }
              >
                {tab.site ? (
                  <>
                    <Line
                      label='Hyrja'
                      value={TRUCK_ACCESS[tab.site.truckAccess]}
                    />
                    <Line
                      label='Shkarkimi'
                      value={`${UNLOADING[tab.site.unloading]}${tab.site.liftingNote ? `, ${tab.site.liftingNote}` : ''}`}
                    />
                    <Line
                      label='Vendi i paletave'
                      value={tab.site.palletPlace}
                    />
                    <Line
                      label='Pranuesi'
                      value={`${tab.site.receiver.fullName}${tab.site.backupReceiver ? ` · rezervë: ${tab.site.backupReceiver.fullName}` : ''}`}
                    />
                    <Line
                      label='Orari i pranimit'
                      value={tab.site.receivingHours}
                    />
                    {tab.site.maxPalletsOnSite && (
                      <Line
                        label='Sa mund të presë në objekt'
                        value={`deri ${tab.site.maxPalletsOnSite} paleta njëherësh`}
                      />
                    )}
                    {tab.site.note && (
                      <Text className='mt-1 text-xs text-secondary'>
                        {tab.site.note}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text className='text-sm text-secondary'>
                    <IconBuildingWarehouse
                      size={14}
                      aria-hidden
                      className='mr-1 inline'
                    />
                    Ende pa plotësuar: asnjë kamion nuk niset pa të.
                  </Text>
                )}
              </Panel>

              <DeliveryNotes trips={tab.trips} />
              <TransportCostPanel tab={tab} />
              <Problems tab={tab} />
            </Box>
          </Box>

          <SiteModal
            projectId={projectId}
            site={tab.site}
            users={people.data?.users ?? []}
            opened={editingSite}
            onClose={() => setEditingSite(false)}
          />
          <ReasonModal
            title='Anulo kërkesën'
            label='Pse anulohet? Materiali lirohet.'
            opened={cancelling !== null}
            loading={cancelRequest.isPending}
            onClose={() => setCancelling(null)}
            onSubmit={(reason) =>
              cancelling !== null &&
              cancelRequest.mutate(
                { id: cancelling, reason },
                { onSuccess: () => setCancelling(null) },
              )
            }
          />
        </Box>
      )}
    </LoadState>
  );
};

export default ProjectTransportTab;
