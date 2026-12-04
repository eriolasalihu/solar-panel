import {
  Anchor,
  Badge,
  Box,
  Button,
  Select,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Callout,
  DayInput,
  DpPageHeader,
  LoadState,
  Panel,
} from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { ChoiceCard } from '@/features/transporti/components';
import type { PlanView, TripPage } from '../api/transporti';
import {
  useCancelRequest,
  useCarriers,
  useJoinTrip,
  usePlanTransport,
  useRequestForPlan,
  useTransportiMe,
} from '../queries';
import { boardPath, projectTransportPath, tripPath } from '../routes';
import {
  formatEuro,
  formatWeight,
  loadOf,
  workingDaysBefore,
  type VehicleFit,
} from '../shared/transporti-load';
import {
  dayTitle,
  driverMessage,
  eurosToCents,
  KIND_LABEL,
  loadText,
  TRUCK_ACCESS,
  UNLOADING,
} from '../text';

const FIT_BADGE: Record<VehicleFit, { label: string; color: string }> = {
  PROPOZIM: { label: 'Propozimi', color: 'success' },
  MJAFTON: { label: 'Mjafton', color: 'neutral' },
  NUK_MJAFTON: { label: 'Nuk mjafton', color: 'danger' },
  NUK_HYN: { label: 'Nuk hyn në objekt', color: 'danger' },
  PA_VINC: { label: 'Pa vinç', color: 'warning' },
};

/** "deri 24 t, 20 paleta · €160" */
const capacityWords = (v: PlanView['vehicles'][number]['vehicle']) =>
  [
    `deri ${formatWeight(v.maxKg)}, ${v.palletPlaces} paleta`,
    v.hasCrane ? 'me vinç' : null,
    v.priceCents !== null
      ? formatEuro(v.priceCents)
      : v.carrier === null
        ? 'pa kosto të jashtme'
        : null,
  ]
    .filter(Boolean)
    .join(' · ');

/** "Rreshti" of the two cards on the left: a label and its value. */
const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <Box className='grid grid-cols-[8rem_minmax(0,1fr)] gap-3 border-t border-line py-2 first:border-0'>
    <Text className='text-sm text-secondary'>{label}</Text>
    <Box className='text-sm text-default'>{children}</Box>
  </Box>
);

const Ready = ({
  ok,
  label,
  state,
}: {
  ok: boolean;
  label: string;
  state: string;
}) => (
  <Box component='li' className='flex items-start gap-2 text-sm'>
    {ok ? (
      <IconCircleCheck
        size={16}
        className='mt-0.5 shrink-0 text-success-fg'
        aria-hidden
      />
    ) : (
      <IconClock
        size={16}
        className='mt-0.5 shrink-0 text-warning-fg'
        aria-hidden
      />
    )}
    <span className='min-w-0 flex-1 text-default'>{label}</span>
    <span className={ok ? 'text-success-fg' : 'text-warning-fg'}>{state}</span>
  </Box>
);

/** After «Konfirmo planin»: the papers and the message for the driver. */
const Done = ({ trip, back }: { trip: TripPage; back: string }) => {
  const notify = useNotification();
  const message = driverMessage(trip);
  const [phone, setPhone] = useState('');
  // A number in any form: only digits and a leading +.
  const dial = phone.replace(/[^\d+]/g, '');
  const body = encodeURIComponent(message);
  return (
    <Box className='mx-auto flex max-w-2xl flex-col gap-4'>
      <DpPageHeader
        eyebrow='Stoku · Transporti'
        title={`${trip.number} u planifikua`}
        description={`Fletëdërgesa ${trip.deliveryNote} u shkrua. Inxhinieri dhe pranuesi u njoftuan për orën.`}
      />
      <Panel
        title='Mesazhi për shoferin'
        description='Shkon me SMS ose Viber. Shoferit nuk i duhet llogari në aplikacion.'
      >
        <Textarea value={message} readOnly autosize minRows={3} />
        <TextInput
          className='mt-3 max-w-xs'
          label='Telefoni i shoferit'
          placeholder='+383 …'
          value={phone}
          onChange={(e) => setPhone(e.currentTarget.value)}
        />
        <Box className='mt-3 flex flex-wrap gap-2'>
          <Button
            component='a'
            href={`sms:${dial}?&body=${body}`}
            disabled={dial.length < 6}
          >
            Dërgo me SMS
          </Button>
          <Button
            component='a'
            href={`viber://forward?text=${body}`}
            variant='light'
          >
            Dërgo me Viber
          </Button>
          <Button
            variant='light'
            onClick={() =>
              void navigator.clipboard
                .writeText(message)
                .then(() => notify.success('Mesazhi për shoferin u kopjua.'))
            }
          >
            Kopjo mesazhin
          </Button>
          <Button component={Link} to={boardPath()}>
            Te plani i javës
          </Button>
          <Button component={Link} to={back} variant='default'>
            Te projekti
          </Button>
        </Box>
      </Panel>
    </Box>
  );
};

/**
 * «Planifiko transportin» (the Plani board), for Besi: the load and the
 * route, the vehicles ranked (the smallest that carries it proposed), the
 * day and the hours, the site's readiness, a return to bring back on the
 * same truck, the cost against the project's budget, and the papers the
 * plan writes.
 */
const PlanPage = () => {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { on } = useTransportiMe();
  const query = useRequestForPlan(Number.isInteger(id) && id > 0 ? id : null);
  const plan = usePlanTransport();
  const cancel = useCancelRequest();
  const share = useJoinTrip();
  const data = query.data;
  /** ACE's own vehicle priced per km, else its usual price. */
  const priceOf = (v: { id: number; priceCents: number | null }) =>
    data?.kmPrice.find((k) => k.vehicleId === v.id)?.cents ?? v.priceCents;

  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [vehicleText, setVehicleText] = useState('');
  /** A typed vehicle's carrier: a Furnitor of type transport, or none (ACE). */
  const [carrierId, setCarrierId] = useState<string | null>(null);
  const carriers = useCarriers(true);
  const [day, setDay] = useState<string | null>(null);
  const [loadAt, setLoadAt] = useState('07:00');
  const [from, setFrom] = useState('08:00');
  const [to, setTo] = useState('10:00');
  const [craneFrom, setCraneFrom] = useState('');
  const [craneTo, setCraneTo] = useState('');
  const [price, setPrice] = useState('');
  const [joined, setJoined] = useState<number[]>([]);
  const [driver, setDriver] = useState('');
  const [plate, setPlate] = useState('');
  const [note, setNote] = useState('');
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');
  const [done, setDone] = useState<TripPage | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!data || started) return;
    setStarted(true);
    const pick = data.vehicles.find((v) => v.fit === 'PROPOZIM');
    if (pick) {
      setVehicleId(pick.vehicle.id);
      const cents =
        data.kmPrice.find((k) => k.vehicleId === pick.vehicle.id)?.cents ??
        pick.vehicle.priceCents;
      if (cents !== null) setPrice(String(cents / 100));
    } else {
      const p = data.proposal;
      setVehicleText(
        `${p.count > 1 ? `${p.count} × ` : ''}${p.label}${p.crane ? ' me vinç' : ''}`,
      );
    }
    const need = data.request.neededBy;
    setDay(need && need >= data.today ? need : data.today);
  }, [data, started]);

  if (done) {
    return (
      <Done
        trip={done}
        back={projectTransportPath(done.project?.id ?? data?.project.id ?? 0)}
      />
    );
  }

  const r = data?.request;
  const site = data?.site ?? null;
  const isReturn = r?.kind === 'KTHIM';
  const chosen = data?.vehicles.find((v) => v.vehicle.id === vehicleId) ?? null;
  const returns = (data?.returns ?? []).filter((x) => joined.includes(x.id));
  const priceCents = eurosToCents(price);
  const busyThatDay = chosen?.busy.filter((b) => b.day === day) ?? [];

  const from_ = r
    ? r.kind === 'DIREKT_NGA_DOGANA'
      ? `Dogana · ${r.customsRelease?.number ?? ''}`
      : isReturn
        ? (data?.project.title ?? 'Objekti')
        : (r.from?.name ?? 'Depo kryesore')
    : '';
  const to_ = r
    ? isReturn
      ? (r.to?.name ?? 'Depo kryesore')
      : (data?.project.title ?? 'Objekti')
    : '';
  const what = r
    ? r.lines
        .map(
          (l) =>
            `${l.quantity.toLocaleString('de-DE')} ${l.product.name}${l.condition === 'DEMTUAR' ? ' (të dëmtuara)' : ''}`,
        )
        .join(', ')
    : '';
  const readyDay = day ? workingDaysBefore(day, 1) : null;

  const valid =
    !!data &&
    (isReturn || data.hasSite) &&
    !!day &&
    day >= data.today &&
    from < to &&
    !craneFrom === !craneTo &&
    (!craneFrom || (craneFrom < craneTo && craneTo > from && craneFrom < to)) &&
    (vehicleId !== null || vehicleText.trim().length >= 2) &&
    (price.trim() === '' || priceCents !== null);

  const confirm = () => {
    if (!data || !day || !valid) return;
    plan.mutate(
      {
        requestIds: [data.request.id, ...joined],
        day,
        loadAt,
        windowFrom: from,
        windowTo: to,
        craneFrom: craneFrom || null,
        craneTo: craneTo || null,
        vehicleId,
        vehicle: vehicleId === null ? vehicleText.trim() : undefined,
        carrierSupplierId:
          vehicleId === null && carrierId ? Number(carrierId) : undefined,
        priceCents: data.can.seeCost ? priceCents : undefined,
        driverName: driver.trim() || null,
        plate: plate.trim() || null,
        note: note.trim() || null,
      },
      { onSuccess: setDone },
    );
  };

  const preview =
    data && day
      ? driverMessage({
          number: data.nextNumbers.trip,
          deliveryNote: data.nextNumbers.deliveryNote,
          kind: data.request.kind,
          day,
          loadAt,
          windowFrom: from,
          windowTo: to,
          craneFrom: craneFrom || null,
          craneTo: craneTo || null,
          customsRelease: data.request.customsRelease,
          from: data.request.from,
          project: data.project,
          load: data.request.load,
          receivers: site ? [site.receiver] : [],
        })
      : '';
  const left =
    data?.cost?.leftCents !== null && data?.cost?.leftCents !== undefined
      ? data.cost.leftCents - (priceCents ?? 0)
      : null;

  return (
    <Box className='flex flex-col gap-5'>
      <LoadState
        loading={query.isLoading}
        error={
          !on && !query.isLoading
            ? 'Transporti nuk është aktiv.'
            : query.isError
              ? 'Kërkesa nuk u gjet, ose nuk keni të drejtë ta planifikoni.'
              : null
        }
        empty={null}
      >
        {data && r && (
          <>
            <DpPageHeader
              eyebrow={
                <Anchor
                  component={Link}
                  to={boardPath()}
                  className='text-secondary'
                >
                  Stoku · Transporti
                </Anchor>
              }
              title='Planifiko transportin'
              aside={
                <Box className='flex gap-2'>
                  <Badge variant='light' size='lg'>
                    {r.number}
                  </Badge>
                  <Badge variant='outline' size='lg' color='neutral'>
                    {data.project.title}
                  </Badge>
                </Box>
              }
              description={`Kërkuar nga ${r.requestedBy.fullName} · bëhet ${data.nextNumbers.trip} kur konfirmohet`}
              action={
                r.status === 'KERKUAR' && (
                  <>
                    <Button
                      variant='default'
                      onClick={() => setRefusing((v) => !v)}
                    >
                      Anulo kërkesën
                    </Button>
                    <Button
                      size='md'
                      disabled={!valid}
                      loading={plan.isPending}
                      onClick={confirm}
                    >
                      Konfirmo planin
                    </Button>
                  </>
                )
              }
            />

            {r.status !== 'KERKUAR' && (
              <Callout tone='info'>
                {r.status === 'PLANIFIKUAR'
                  ? 'Kjo kërkesë është planifikuar.'
                  : 'Kjo kërkesë është anuluar.'}
              </Callout>
            )}
            {refusing && (
              <Callout
                tone='danger'
                title='Anulo kërkesën'
                action={
                  <Button
                    color='danger'
                    disabled={reason.trim().length < 3}
                    loading={cancel.isPending}
                    onClick={() =>
                      cancel.mutate(
                        { id: r.id, reason: reason.trim() },
                        { onSuccess: () => void navigate(boardPath()) },
                      )
                    }
                  >
                    Anulo dhe liro materialin
                  </Button>
                }
              >
                <TextInput
                  label='Pse?'
                  value={reason}
                  onChange={(e) => setReason(e.currentTarget.value)}
                  placeholder='p.sh. objekti nuk është gati'
                />
              </Callout>
            )}
            {data.permitWarning && !isReturn && (
              <Callout tone='warning' title='Leja dhe kyçja'>
                {data.permitWarning}
              </Callout>
            )}
            {!data.hasSite && !isReturn && (
              <Callout tone='warning'>
                Objekti ende s’ka «si pranohet materiali». Pa të asnjë kamion
                nuk niset.
              </Callout>
            )}

            <Box className='grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]'>
              <Box className='flex flex-col gap-5'>
                <Panel title='Ngarkesa dhe rruga'>
                  <Row label='Nga, ku'>
                    {from_} → {to_}
                  </Row>
                  <Row label='Ngarkesa'>
                    {what} · {loadText(r.load, formatWeight)}
                    {r.emptyPallets ? ` · ${r.emptyPallets} paleta bosh` : ''}
                  </Row>
                  <Row label='Lloji'>{KIND_LABEL[r.kind]}</Row>
                  {r.customsRelease?.dud && (
                    <Row label='DUD'>{r.customsRelease.dud}</Row>
                  )}
                  {r.phase && (
                    <Row label='Për fazën'>
                      {r.phase.nr} {r.phase.title}
                    </Row>
                  )}
                  <Row label='Duhet në objekt'>
                    {r.neededBy ? `deri ${dayTitle(r.neededBy)}` : 'Pa afat'}
                  </Row>
                  {r.note && <Row label='Shënimi'>{r.note}</Row>}
                </Panel>

                <Panel
                  title='Automjeti'
                  description='Aplikacioni propozon më të voglin që e mban ngarkesën.'
                >
                  <Box className='flex flex-col gap-2'>
                    {data.vehicles.map((v) => {
                      const badge = FIT_BADGE[v.fit];
                      const usable =
                        v.fit === 'PROPOZIM' || v.fit === 'MJAFTON';
                      const busy = v.busy.filter((b) => b.day === day);
                      return (
                        <ChoiceCard
                          key={v.vehicle.id}
                          selected={vehicleId === v.vehicle.id}
                          disabled={!usable}
                          onClick={() => {
                            setVehicleId(v.vehicle.id);
                            const cents = priceOf(v.vehicle);
                            if (cents !== null) setPrice(String(cents / 100));
                          }}
                          title={
                            v.vehicle.carrier
                              ? `${v.vehicle.carrier} · ${v.vehicle.name}`
                              : v.vehicle.name
                          }
                          aside={
                            <>
                              <Badge
                                size='sm'
                                variant='light'
                                color={
                                  vehicleId === v.vehicle.id
                                    ? 'info'
                                    : badge.color
                                }
                              >
                                {vehicleId === v.vehicle.id
                                  ? 'Zgjedhur'
                                  : badge.label}
                              </Badge>
                              {usable && (
                                <Badge
                                  size='sm'
                                  variant='outline'
                                  color={busy.length ? 'warning' : 'success'}
                                >
                                  {busy.length
                                    ? `I zënë ${busy.map((b) => `${b.from}–${b.to}`).join(', ')}`
                                    : 'I lirë'}
                                </Badge>
                              )}
                            </>
                          }
                          note={
                            <>
                              {capacityWords(v.vehicle)}
                              <br />
                              {v.why}
                              {data.kmPrice.some(
                                (k) => k.vehicleId === v.vehicle.id,
                              ) && site?.distanceKm ? (
                                <>
                                  <br />
                                  {`Për km: ${site.distanceKm} km × 2 = ${formatEuro(priceOf(v.vehicle) ?? 0)}`}
                                </>
                              ) : null}
                            </>
                          }
                        />
                      );
                    })}
                    <ChoiceCard
                      selected={vehicleId === null}
                      onClick={() => setVehicleId(null)}
                      title='Tjetër automjet'
                      note={
                        data.vehicles.length
                          ? 'Një automjet që s’është te lista.'
                          : 'Lista e automjeteve është bosh: shtojini te «Automjetet».'
                      }
                    />
                    {vehicleId === null && (
                      <Box className='grid gap-3 sm:grid-cols-2'>
                        <TextInput
                          label='Automjeti'
                          value={vehicleText}
                          onChange={(e) =>
                            setVehicleText(e.currentTarget.value)
                          }
                          required
                        />
                        <Select
                          label='Transportuesi'
                          description='Furnitorët e llojit «transport & shpedicion»'
                          placeholder='bosh: i ACE-s'
                          data={(carriers.data ?? []).map((c) => ({
                            value: String(c.id),
                            label: c.name,
                          }))}
                          value={carrierId}
                          onChange={setCarrierId}
                          clearable
                          searchable
                        />
                      </Box>
                    )}
                  </Box>
                </Panel>

                <Panel title='Dita dhe ora'>
                  <Box className='grid gap-3 sm:grid-cols-2'>
                    <DayInput
                      label='Dita'
                      value={day}
                      onChange={setDay}
                      minDate={data.today}
                      required
                    />
                    <TimeInput
                      label={
                        isReturn ? 'Ngarkimi në objekt' : 'Ngarkimi në depo'
                      }
                      value={loadAt}
                      onChange={(e) => setLoadAt(e.currentTarget.value)}
                    />
                    <TimeInput
                      label={
                        isReturn
                          ? 'Shkarkimi në depo nga'
                          : 'Shkarkimi në objekt nga'
                      }
                      value={from}
                      onChange={(e) => setFrom(e.currentTarget.value)}
                    />
                    <TimeInput
                      label='deri'
                      value={to}
                      onChange={(e) => setTo(e.currentTarget.value)}
                      error={
                        from >= to
                          ? 'Ora e fundit duhet pas së parës.'
                          : undefined
                      }
                    />
                  </Box>
                  {!isReturn &&
                    (site?.unloading === 'VINC' || craneFrom || craneTo) && (
                      <Box className='mt-3 grid gap-3 sm:grid-cols-2'>
                        <TimeInput
                          label='Vinçi në objekt nga'
                          description='Kulmi: vinçi dhe kamioni në të njëjtat orë.'
                          value={craneFrom}
                          onChange={(e) => setCraneFrom(e.currentTarget.value)}
                        />
                        <TimeInput
                          label='deri'
                          value={craneTo}
                          onChange={(e) => setCraneTo(e.currentTarget.value)}
                          error={
                            craneFrom && craneTo && craneFrom >= craneTo
                              ? 'Ora e fundit duhet pas së parës.'
                              : craneFrom &&
                                  craneTo &&
                                  (craneTo <= from || craneFrom >= to)
                                ? 'Vinçi duhet të jetë aty kur vjen kamioni.'
                                : undefined
                          }
                        />
                      </Box>
                    )}
                  {site?.liftingNote && (
                    <Text className='mt-3 text-sm text-default'>
                      <strong>Përputhja:</strong> {site.liftingNote}
                    </Text>
                  )}
                  {site && (
                    <Text className='mt-1 text-xs text-secondary'>
                      Orari i pranimit në objekt: {site.receivingHours}
                    </Text>
                  )}
                  {busyThatDay.length > 0 && (
                    <Callout tone='warning' className='mt-3'>
                      {chosen?.vehicle.name} atë ditë:{' '}
                      {busyThatDay
                        .map((b) => `${b.number} ${b.from}–${b.to}`)
                        .join(', ')}
                      .
                    </Callout>
                  )}
                </Panel>

                {!isReturn && (
                  <Panel
                    title='Gatishmëria e objektit'
                    description='Asnjë kamion nuk niset për një objekt që s’mund ta shkarkojë.'
                  >
                    {site ? (
                      <Box component='ul' className='flex flex-col gap-2'>
                        <Ready
                          ok={chosen?.fit !== 'NUK_HYN'}
                          label={TRUCK_ACCESS[site.truckAccess]}
                          state={
                            !chosen
                              ? 'Në rregull'
                              : chosen.fit === 'NUK_HYN'
                                ? `${chosen.vehicle.name} nuk hyn`
                                : `${chosen.vehicle.name} hyn`
                          }
                        />
                        <Ready
                          ok={
                            r.unloading !== 'KAMION_ME_VINC' ||
                            !!chosen?.vehicle.hasCrane
                          }
                          label={`Pajisja për shkarkim: ${UNLOADING[r.unloading].toLowerCase()}`}
                          state={
                            r.unloading === 'KAMION_ME_VINC'
                              ? chosen?.vehicle.hasCrane
                                ? 'Kamioni ka vinç'
                                : 'Duhet kamion me vinç'
                              : 'Në rregull'
                          }
                        />
                        <Ready
                          ok
                          label={`Vendi i paletave: ${site.palletPlace}`}
                          state='Në rregull'
                        />
                        <Ready
                          ok
                          label={`Pranuesi: ${site.receiver.fullName}${site.backupReceiver ? `, zëvendës ${site.backupReceiver.fullName}` : ''}`}
                          state='I caktuar'
                        />
                        <Ready
                          ok={false}
                          label='“Gati për pranim”, një ditë para'
                          state={
                            readyDay
                              ? `Pritet ${dayTitle(readyDay).split(',')[0]?.toLowerCase()}`
                              : 'Pritet'
                          }
                        />
                      </Box>
                    ) : (
                      <Text className='text-sm text-secondary'>
                        Objekti s’është plotësuar.
                      </Text>
                    )}
                  </Panel>
                )}
              </Box>

              <Box className='flex flex-col gap-5'>
                {data.returns.length > 0 && (
                  <Panel
                    title={
                      data.returns.some((x) => x.kind !== 'KTHIM')
                        ? 'Bashko në të njëjtin kamion'
                        : 'Bashko një kthim'
                    }
                    description='Rregulli 6: i njëjti objekt, një kamion.'
                    compact
                  >
                    {data.returns.map((x) => {
                      const on = joined.includes(x.id);
                      const load = loadOf(
                        x.lines.map((l) => ({
                          pallets: l.pallets,
                          quantity: l.quantity,
                          packing: l.product.packing,
                        })),
                      );
                      return (
                        <Box
                          key={x.id}
                          className='mb-2 flex flex-col gap-2 last:mb-0'
                        >
                          <Text className='text-sm text-default'>
                            <strong>{x.number}</strong>:{' '}
                            {[
                              x.emptyPallets
                                ? `${x.emptyPallets} paleta bosh`
                                : null,
                              ...x.lines.map(
                                (l) =>
                                  `${l.quantity} ${l.product.name}${l.condition === 'DEMTUAR' ? ' të dëmtuara' : ''}`,
                              ),
                            ]
                              .filter(Boolean)
                              .join(' dhe ')}{' '}
                            {x.kind === 'KTHIM'
                              ? `presin te ${data.project.title}. I njëjti kamion i kthen në depo dhe kursehet një udhëtim.`
                              : `duhen te ${data.project.title}${x.neededBy ? ` deri ${dayTitle(x.neededBy)}` : ''}. Shkojnë me të njëjtin kamion.`}
                            {load.kg ? ` (${formatWeight(load.kg)})` : ''}
                            {x.photoCount > 0 ? ` · ${x.photoCount} foto` : ''}
                          </Text>
                          <Button
                            size='xs'
                            variant={on ? 'filled' : 'light'}
                            className='self-start'
                            onClick={() =>
                              setJoined((all) =>
                                on
                                  ? all.filter((i) => i !== x.id)
                                  : [...all, x.id],
                              )
                            }
                          >
                            {on
                              ? 'U bashkua · hiqe'
                              : x.kind === 'KTHIM'
                                ? 'Bashko kthimin'
                                : `Bashko ${x.number}`}
                          </Button>
                        </Box>
                      );
                    })}
                    {returns.length > 0 && (
                      <Text className='mt-1 text-xs text-secondary'>
                        Shkon në të njëjtin {data.nextNumbers.trip}.
                      </Text>
                    )}
                  </Panel>
                )}

                {data.sharedTrips.length > 0 && r.status === 'KERKUAR' && (
                  <Panel
                    title='Bashkoje me një kamion të planifikuar'
                    description='I njëjti objekt, ose një objekt tjetër: kostoja ndahet sipas paletave.'
                    compact
                  >
                    {data.sharedTrips.map((t) => (
                      <Box
                        key={t.id}
                        className='mb-2 flex flex-col gap-1 last:mb-0'
                      >
                        <Text className='text-sm text-default'>
                          <strong>{t.number}</strong> · {dayTitle(t.day)}{' '}
                          {t.windowFrom}–{t.windowTo} · {t.project?.title}
                          {t.sameSite ? ' · i njëjti objekt' : ''}
                          {t.sameDay ? ' · dita që duhet' : ''}
                        </Text>
                        <Text className='text-xs text-secondary'>
                          {t.carrier ? `${t.carrier} · ` : ''}
                          {t.vehicle} · {t.pallets} paleta
                          {t.room !== null ? ` · vend për ${t.room}` : ''}
                        </Text>
                        <Button
                          size='xs'
                          variant='light'
                          className='self-start'
                          loading={share.isPending}
                          onClick={() =>
                            share.mutate(
                              { requestId: r.id, transportId: t.id },
                              {
                                onSuccess: (trip) =>
                                  void navigate(tripPath(trip.id)),
                              },
                            )
                          }
                        >
                          Bashko me {t.number}
                        </Button>
                      </Box>
                    ))}
                  </Panel>
                )}

                {data.can.seeCost && (
                  <Panel title='Kostoja' compact>
                    <Box className='flex flex-col gap-2'>
                      <TextInput
                        label='Çmimi i dakorduar (€)'
                        value={price}
                        onChange={(e) => setPrice(e.currentTarget.value)}
                        error={
                          price.trim() !== '' && priceCents === null
                            ? 'Shkruani një shumë.'
                            : undefined
                        }
                      />
                      {data.cost && (
                        <>
                          <Row label='Buxheti'>
                            {data.cost.budgetCents !== null
                              ? formatEuro(data.cost.budgetCents)
                              : 'Pa ofertë'}
                          </Row>
                          <Row label='I shpenzuar'>
                            {formatEuro(data.cost.spentCents)}
                          </Row>
                          <Row label='Mbetet pas'>
                            {left !== null ? (
                              <span
                                className={
                                  left < 0
                                    ? 'font-semibold text-danger-fg'
                                    : 'font-semibold'
                                }
                              >
                                {formatEuro(left)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </Row>
                        </>
                      )}
                    </Box>
                  </Panel>
                )}

                <Panel
                  title='Letrat i shkruan aplikacioni'
                  description='Krijohen kur konfirmohet plani.'
                  compact
                >
                  <Box
                    component='ul'
                    className='flex flex-col gap-2 text-sm text-default'
                  >
                    <li>
                      <strong>
                        Fletëdërgesa {data.nextNumbers.deliveryNote}
                      </strong>{' '}
                      udhëton me ngarkesën; nënshkruhet në ngarkim dhe në pranim
                    </li>
                    {(chosen?.vehicle.carrier ||
                      (vehicleId === null && carrierId)) && (
                      <li>
                        <strong>Porosia për transportuesin</strong> rruga, ora,
                        ngarkesa dhe çmimi i dakorduar
                      </li>
                    )}
                  </Box>
                  <Box className='mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1'>
                    <TextInput
                      size='xs'
                      label='Shoferi (nëse dihet)'
                      value={driver}
                      onChange={(e) => setDriver(e.currentTarget.value)}
                    />
                    <TextInput
                      size='xs'
                      label='Targa'
                      value={plate}
                      onChange={(e) => setPlate(e.currentTarget.value)}
                    />
                    <TextInput
                      size='xs'
                      label='Shënim'
                      value={note}
                      onChange={(e) => setNote(e.currentTarget.value)}
                    />
                  </Box>
                </Panel>

                <Panel title='Mesazhi për shoferin' compact>
                  <Text className='rounded-lg bg-surface-muted p-3 text-sm text-default'>
                    {preview}
                  </Text>
                  <Text className='mt-2 text-xs text-secondary'>
                    Shkon me SMS ose Viber. Shoferit nuk i duhet llogari në
                    aplikacion.
                  </Text>
                </Panel>
                {data.vehicles.some((v) => v.fit === 'NUK_HYN') && (
                  <Box className='flex gap-2 text-xs text-secondary'>
                    <IconAlertTriangle size={14} aria-hidden /> Disa automjete
                    nuk hyjnë te objekti.
                  </Box>
                )}
              </Box>
            </Box>
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default PlanPage;
