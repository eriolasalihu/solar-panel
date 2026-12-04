import {
  Badge,
  Box,
  Button,
  Progress,
  Table,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconChevronDown,
  IconChevronRight,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LoadState, Panel, StatusPill } from '@/components/common';
import type { BoardTrip, TransportBoard as Board } from '../api/transporti';
import { useJoinTrip, useTransportBoard, useTransportiMe } from '../queries';
import { planPath, projectTransportPath, tripPath } from '../routes';
import CarrierBills from './CarrierBills';
import TransportDecisions from './TransportDecisions';
import { formatEuro, formatWeight } from '../shared/transporti-load';
import {
  BOUNCED_LOOK,
  customsLook,
  dayTitle,
  receiptLook,
  HELD_LOOK,
  LATE_LOOK,
  READY_LOOK,
  TRIP_LOOKS,
  UNCONFIRMED_LOOK,
} from '../text';

const Tile = ({
  label,
  value,
  note,
  alarm,
}: {
  label: string;
  value: string;
  note: string | null;
  alarm?: boolean;
}) => (
  <Box
    className={`rounded-card-sm p-4 shadow-card ${alarm ? 'bg-warning-soft' : 'bg-surface'}`}
  >
    <Text className='text-sm text-secondary'>{label}</Text>
    <Text className='text-xl font-bold text-default'>{value}</Text>
    {note && <Text className='text-xs text-secondary'>{note}</Text>}
  </Box>
);

const nTrips = (n: number) => `${n} ${n === 1 ? 'transport' : 'transporte'}`;

/** The «Gjendja» column of a trip. */
const TripState = ({ t }: { t: BoardTrip }) => (
  <Box className='flex flex-wrap gap-1'>
    {t.waitsCustoms ? (
      <StatusPill
        look={customsLook(
          t.customsWaitingSince,
          new Date().toISOString().slice(0, 10),
        )}
        size='sm'
      />
    ) : (
      <StatusPill look={TRIP_LOOKS[t.status]} size='sm' />
    )}
    {t.held && <StatusPill look={HELD_LOOK} size='sm' />}
    {t.bounced && <StatusPill look={BOUNCED_LOOK} size='sm' />}
    {t.late && <StatusPill look={LATE_LOOK} size='sm' />}
    {t.receipt === 'ME_VEREJTJE' && (
      <StatusPill look={receiptLook(t)} size='sm' />
    )}
    {t.returnWaiting && (
      <Badge size='sm' variant='light' color='warning'>
        Kthimi pret numërimin
      </Badge>
    )}
  </Box>
);

/** One day of the week's plan. */
const Day = ({
  d,
  seeCost,
}: {
  d: Board['days'][number];
  seeCost: boolean;
}) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(!d.past);
  const title = d.today ? `Sot · ${dayTitle(d.day)}` : dayTitle(d.day);
  const head = (
    <Box className='flex flex-wrap items-baseline gap-2'>
      <Text className='text-sm font-bold text-default'>{title}</Text>
      <Text className='text-xs text-secondary'>
        {d.trips.length ? nTrips(d.trips.length) : 'asnjë transport'}
      </Text>
    </Box>
  );
  return (
    <Box className='border-t border-line py-3 first:border-0'>
      {d.past ? (
        <UnstyledButton
          onClick={() => setOpen((v) => !v)}
          className='flex items-center gap-1'
          aria-expanded={open}
        >
          {open ? (
            <IconChevronDown size={14} />
          ) : (
            <IconChevronRight size={14} />
          )}
          {head}
        </UnstyledButton>
      ) : (
        head
      )}
      {d.warnings.map((w) => (
        <Box
          key={w}
          className='mt-2 flex gap-2 rounded-lg bg-warning-soft p-2 text-sm text-warning-fg'
        >
          <IconAlertTriangle
            size={16}
            className='mt-0.5 shrink-0'
            aria-hidden
          />{' '}
          {w}
        </Box>
      ))}
      {open && d.trips.length > 0 && (
        <Table.ScrollContainer minWidth={760} className='mt-2'>
          <Table verticalSpacing='xs' highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Ora</Table.Th>
                <Table.Th>Nga, ku</Table.Th>
                <Table.Th>Ngarkesa</Table.Th>
                <Table.Th>Automjeti</Table.Th>
                <Table.Th>Objekti</Table.Th>
                <Table.Th>Gjendja</Table.Th>
                {seeCost && <Table.Th className='text-right'>Kostoja</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {d.trips.map((t) => (
                <Table.Tr
                  key={t.id}
                  className='cursor-pointer'
                  onClick={() => void navigate(tripPath(t.id))}
                >
                  <Table.Td className='whitespace-nowrap'>
                    <Text className='text-sm font-semibold'>
                      {t.windowFrom}–{t.windowTo}
                    </Text>
                    <Text className='text-xs text-secondary'>{t.number}</Text>
                    {t.craneFrom && t.craneTo && (
                      <Text className='text-xs text-secondary'>
                        vinçi {t.craneFrom}–{t.craneTo}
                      </Text>
                    )}
                    {t.dud && (
                      <Text className='text-xs text-secondary'>
                        DUD {t.dud}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Text className='text-sm'>{t.from}</Text>
                    <Text className='flex items-center gap-1 text-xs text-secondary'>
                      <IconArrowRight size={12} aria-hidden /> {t.to}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text className='text-sm'>{t.what}</Text>
                    <Text className='text-xs text-secondary'>
                      {t.size}
                      {t.hasReturn ? ' · me kthim' : ''}
                    </Text>
                  </Table.Td>
                  <Table.Td className='text-sm'>
                    {t.carrier ? `${t.carrier} · ${t.vehicle}` : t.vehicle}
                  </Table.Td>
                  <Table.Td>
                    {t.kind === 'KTHIM' || t.status !== 'PLANIFIKUAR' ? (
                      <Text className='text-xs text-secondary'>—</Text>
                    ) : (
                      <StatusPill
                        look={t.ready ? READY_LOOK : UNCONFIRMED_LOOK}
                        size='sm'
                      />
                    )}
                  </Table.Td>
                  <Table.Td>
                    <TripState t={t} />
                  </Table.Td>
                  {seeCost && (
                    <Table.Td className='whitespace-nowrap text-right text-sm'>
                      {t.priceCents !== null
                        ? formatEuro(t.priceCents + (t.extraCents ?? 0))
                        : '—'}
                    </Table.Td>
                  )}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Box>
  );
};

/**
 * Stoku → Transporti (the Main board), Besi's desk: four numbers; the
 * requests that wait for a plan, each with its load counted and the
 * vehicle proposed (a return offered to the truck already going there);
 * the week's plan, one row per trip; the vehicles; the cost per project.
 */
const TransportBoard = () => {
  const { on } = useTransportiMe();
  const query = useTransportBoard(on);
  const join = useJoinTrip();
  const b = query.data;
  return (
    <LoadState
      loading={query.isLoading}
      error={query.isError ? 'Transporti nuk u ngarkua.' : null}
      empty={null}
    >
      {b && (
        <Box className='flex flex-col gap-5'>
          <Text className='-mt-2 text-sm text-secondary'>
            Transporti · çdo lëvizje e materialit brenda Kosovës
          </Text>
          <Box className='grid grid-cols-2 gap-3 xl:grid-cols-4'>
            <Tile
              label='Sot'
              value={nTrips(b.tiles.today.count)}
              note={
                b.tiles.today.count
                  ? `${b.tiles.today.onRoad} në rrugë · ${b.tiles.today.afternoon} pas dite`
                  : null
              }
            />
            <Tile
              label='Kërkesa pa plan'
              value={String(b.tiles.unplanned.count)}
              note={
                b.tiles.unplanned.oldestWaits
                  ? `më e vjetra pret ${b.tiles.unplanned.oldestWaits}`
                  : null
              }
              alarm={b.tiles.unplanned.count > 0}
            />
            <Tile
              label='Këtë javë'
              value={nTrips(b.tiles.week.count)}
              note={`${b.tiles.week.pallets} paleta · ${b.tiles.week.projects} ${b.tiles.week.projects === 1 ? 'objekt' : 'objekte'}`}
            />
            <Tile
              label='Me problem'
              value={String(b.tiles.problems.count)}
              note={b.tiles.problems.first}
              alarm={b.tiles.problems.count > 0}
            />
          </Box>

          <TransportDecisions />

          <Box className='grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]'>
            <Box className='flex flex-col gap-5'>
              <Panel
                title='Kërkesa pa plan'
                description='Aplikacioni e ka numëruar ngarkesën dhe propozon automjetin. Ti cakton ditën dhe orën.'
              >
                {b.unplanned.length === 0 ? (
                  <Text className='text-sm text-secondary'>
                    Asnjë kërkesë nuk pret.
                  </Text>
                ) : (
                  <Box className='flex flex-col'>
                    {b.unplanned.map((r) => (
                      <Box
                        key={r.id}
                        className='flex flex-col gap-2 border-t border-line py-3 first:border-0 first:pt-0 sm:flex-row sm:items-center'
                      >
                        <Box className='min-w-0 flex-1'>
                          <Box className='flex flex-wrap items-center gap-2'>
                            <Text className='text-sm font-bold text-default'>
                              {r.number}
                            </Text>
                            <Text className='text-sm text-default'>
                              {r.from}{' '}
                              <IconArrowRight
                                size={12}
                                className='inline'
                                aria-hidden
                              />{' '}
                              {r.to}
                            </Text>
                            {r.customsRelease && !r.customsRelease.cleared && (
                              <StatusPill
                                look={customsLook(
                                  r.customsRelease.waitingSince,
                                  new Date().toISOString().slice(0, 10),
                                )}
                                size='sm'
                              />
                            )}
                          </Box>
                          <Text className='text-sm text-default'>
                            {r.what}
                            {r.size ? ` · ${r.size}` : ''}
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
                          {r.joinWith?.kind === 'REQUEST' ? (
                            <Button
                              size='xs'
                              variant='light'
                              component={Link}
                              to={planPath(r.joinWith.id)}
                            >
                              Bashkoje me {r.joinWith.number}
                            </Button>
                          ) : r.joinWith?.kind === 'TRIP' ? (
                            <Button
                              size='xs'
                              variant='light'
                              loading={join.isPending}
                              onClick={() =>
                                r.joinWith &&
                                join.mutate({
                                  requestId: r.id,
                                  transportId: r.joinWith.id,
                                })
                              }
                            >
                              Bashkoje me {r.joinWith.number}
                            </Button>
                          ) : (
                            <Badge variant='light' color='neutral'>
                              {r.chip}
                            </Badge>
                          )}
                          {b.can.plan && (
                            <Button
                              size='xs'
                              component={Link}
                              to={planPath(r.id)}
                            >
                              Planifiko
                            </Button>
                          )}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </Panel>

              <Panel
                title='Plani i javës'
                description='Një rresht është një udhëtim i një automjeti.'
              >
                {b.days.map((d) => (
                  <Day key={d.day} d={d} seeCost={b.can.seeCost} />
                ))}
              </Panel>
            </Box>

            <Box className='flex flex-col gap-5'>
              <Panel title='Automjetet' compact>
                {b.vehicles.length === 0 ? (
                  <Text className='text-sm text-secondary'>
                    Shtoni automjetet te «Automjetet».
                  </Text>
                ) : (
                  <Box className='flex flex-col gap-3'>
                    {b.vehicles.map((v) => (
                      <Box
                        key={v.id}
                        className='flex items-start justify-between gap-2'
                      >
                        <Box className='min-w-0'>
                          <Text className='text-sm font-semibold text-default'>
                            {v.carrier ? `${v.carrier} · ${v.name}` : v.name}
                          </Text>
                          <Text className='text-xs text-secondary'>
                            deri {formatWeight(v.maxKg)}
                            {v.hasCrane
                              ? ' · shkarkon vetë'
                              : ` · ${v.palletPlaces} paleta`}
                          </Text>
                        </Box>
                        <Badge
                          size='sm'
                          variant='light'
                          color={
                            v.state.key === 'I_LIRE'
                              ? 'success'
                              : v.state.key === 'NE_RRUGE'
                                ? 'info'
                                : 'warning'
                          }
                        >
                          {v.state.text}
                        </Badge>
                      </Box>
                    ))}
                  </Box>
                )}
              </Panel>

              {b.can.seeCost && (
                <Panel
                  title='Kostoja e transportit sipas projektit'
                  description='Buxheti vjen nga rreshti i transportit në ofertë.'
                  compact
                >
                  {b.costs.length === 0 ? (
                    <Text className='text-sm text-secondary'>
                      Ende asnjë kosto.
                    </Text>
                  ) : (
                    <Box className='flex flex-col gap-3'>
                      {b.costs.map((c) => {
                        const pct = c.budgetCents
                          ? Math.min(100, (c.spentCents / c.budgetCents) * 100)
                          : 0;
                        const over =
                          c.budgetCents !== null &&
                          c.spentCents > c.budgetCents;
                        return (
                          <Box key={c.project.id}>
                            <Box className='flex justify-between gap-2'>
                              <Text
                                component={Link}
                                to={projectTransportPath(c.project.id)}
                                className='text-sm text-default hover:underline'
                              >
                                {c.project.title}
                              </Text>
                              <Text
                                className={`text-sm ${over ? 'font-semibold text-danger-fg' : 'text-secondary'}`}
                              >
                                {formatEuro(c.spentCents)}
                                {c.budgetCents !== null
                                  ? ` nga ${formatEuro(c.budgetCents)}`
                                  : ''}
                              </Text>
                            </Box>
                            {c.budgetCents !== null && (
                              <Progress
                                value={pct}
                                color={
                                  over
                                    ? 'danger'
                                    : pct > 85
                                      ? 'warning'
                                      : 'info'
                                }
                                size='sm'
                                mt={4}
                                aria-label={`Kostoja e ${c.project.title}`}
                              />
                            )}
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </Panel>
              )}
              {b.can.seeCost && <CarrierBills />}
            </Box>
          </Box>
        </Box>
      )}
    </LoadState>
  );
};

export default TransportBoard;
