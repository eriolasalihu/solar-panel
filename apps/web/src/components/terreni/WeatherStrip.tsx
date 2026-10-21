import {
  Box,
  Button,
  Collapse,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBolt,
  IconChevronDown,
  IconCloud,
  IconCloudRain,
  IconCloudStorm,
  IconCurrentLocation,
  IconDroplet,
  IconMapPin,
  IconMist,
  IconSnowflake,
  IconSun,
  IconTemperatureMinus,
  IconTemperaturePlus,
  IconWind,
  type Icon,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useFieldWeather, useSaveFieldPlan } from '@/api/queries';
import { Callout, IconTile } from '@/components/common';
import { cx } from '@/components/common/cx';
import { TONE_DOT_CLASSES, TONE_SURFACE_CLASSES } from '@/config';
import type {
  FieldWeatherDay,
  FieldWeatherKind,
  FieldWeatherWarning,
} from '@/interfaces';
import { formatDate, formatDayLabel, pluralize } from '@/utils';

type WeatherStripProps = {
  projectId: number;
  /** The field worker's copy (their assigned projects only). */
  mine?: boolean;
  /** Staff on a project with a plan: may set the site's location. */
  canSetLocation?: boolean;
  /** The project's name, when several sites are listed together. */
  projectTitle?: string;
  /**
   * One row (the Terreni hub, several sites): the name, the 3 days as
   * small chips and the warnings folded into one line that opens.
   */
  compact?: boolean;
  className?: string;
};

const KIND_ICONS: Record<FieldWeatherKind, Icon> = {
  SUN: IconSun,
  CLOUD: IconCloud,
  FOG: IconMist,
  RAIN: IconCloudRain,
  SNOW: IconSnowflake,
  STORM: IconCloudStorm,
};

/** "Sot", "Nesër", else the weekday: "E enjte". */
const dayName = (date: string) => {
  const near = formatDayLabel(date);
  const word =
    near === 'sot' || near === 'nesër' ? near : formatDate(date, 'EEEE');
  return word.charAt(0).toUpperCase() + word.slice(1);
};

/** "42.38, 20.43" or "42.38 20.43" (as copied from Google Maps). */
const parseCoords = (text: string) => {
  const parts = text
    .trim()
    .split(/[\s,;]+/)
    .map(Number);
  const [lat, lng] = parts;
  if (parts.length !== 2 || lat === undefined || lng === undefined) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
};

/**
 * "Moti në terren": the site's next 3 days as three tiles (sky, °C, rain,
 * gusts), a tile tinted when something gets in the way of the phases now
 * running, and those warnings under it, grouped by day. Without a location, staff set it once
 * (here on site, or by pasting the coordinates); workers see nothing.
 */
const WeatherStrip = ({
  projectId,
  mine = false,
  canSetLocation = false,
  projectTitle,
  compact = false,
  className,
}: WeatherStripProps) => {
  const weather = useFieldWeather(projectId, mine);
  const data = weather.data;
  if (!data) return null;

  if (compact) {
    return (
      <CompactWeather
        projectId={projectId}
        title={projectTitle ?? 'Moti në terren'}
        days={data.location ? data.days : null}
        canSetLocation={canSetLocation}
        className={className}
      />
    );
  }

  if (!data.location) {
    return canSetLocation ? (
      <LocationForm
        projectId={projectId}
        projectTitle={projectTitle}
        className={className}
      />
    ) : null;
  }
  if (data.days.length === 0) {
    return (
      <Text className={cx('text-sm text-secondary', className)}>
        {projectTitle ? `${projectTitle}: m` : 'M'}oti nuk u ngarkua tani.
        Provoni përsëri më vonë.
      </Text>
    );
  }

  const warned = data.days.filter((d) => d.warnings.length > 0);
  return (
    <Box
      component='section'
      aria-label='Moti në terren'
      className={cx('flex flex-col gap-3', className)}
    >
      <Text component='h2' className='text-sm font-semibold text-default'>
        {projectTitle ? `Moti · ${projectTitle}` : 'Moti në terren'}
      </Text>
      <Box className='-mt-1 grid grid-cols-3 gap-2'>
        {data.days.map((day) => (
          <DayTile key={day.date} day={day} />
        ))}
      </Box>
      {warned.length > 0 && <WeatherAlerts days={warned} />}
    </Box>
  );
};

const WARNING_ICONS: Record<FieldWeatherWarning['kind'], Icon> = {
  STORM: IconBolt,
  WIND: IconWind,
  RAIN: IconCloudRain,
  SNOW: IconSnowflake,
  FROST: IconTemperatureMinus,
  HEAT: IconTemperaturePlus,
};

/**
 * "Kujdes nga moti": one quiet card, the days as small headings and each
 * risk as a row (a tinted icon, the risk in bold, what it stops under it);
 * the dangerous ones carry a "Rrezik" tag. Colour only on the icons and
 * the dot, so the card reads calm but the danger stands out.
 */
const WeatherAlerts = ({ days }: { days: FieldWeatherDay[] }) => {
  const all = days.flatMap((d) => d.warnings);
  const danger = all.some((w) => w.level === 'DANGER');
  return (
    <Box
      role='status'
      className='overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-line'
    >
      <Box className='flex items-center gap-2 border-b border-line px-4 py-3'>
        <span className='relative flex h-2.5 w-2.5' aria-hidden>
          <span
            className={cx(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none',
              TONE_DOT_CLASSES[danger ? 'danger' : 'warning'],
            )}
          />
          <span
            className={cx(
              'relative inline-flex h-2.5 w-2.5 rounded-full',
              TONE_DOT_CLASSES[danger ? 'danger' : 'warning'],
            )}
          />
        </span>
        <Text className='flex-1 text-sm font-semibold text-default'>
          Kujdes nga moti
        </Text>
        <span className='rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-secondary'>
          {pluralize(all.length, 'paralajmërim', 'paralajmërime')}
        </span>
      </Box>
      <Box className='flex flex-col divide-y divide-line'>
        {days.map((day) => (
          <Box key={day.date} className='px-4 py-3'>
            <Text className='mb-2 text-[11px] font-semibold uppercase tracking-wider text-tertiary'>
              {dayName(day.date)}
            </Text>
            <Box component='ul' className='flex flex-col gap-3'>
              {day.warnings.map((w) => (
                <Box
                  component='li'
                  key={w.title}
                  className='flex items-start gap-3'
                >
                  <IconTile
                    icon={WARNING_ICONS[w.kind]}
                    tone={w.level === 'DANGER' ? 'danger' : 'warning'}
                    size='sm'
                  />
                  <Box className='min-w-0 flex-1'>
                    <Box className='flex flex-wrap items-center gap-x-2'>
                      <Text className='text-sm font-semibold text-default'>
                        {w.title}
                      </Text>
                      {w.level === 'DANGER' && (
                        <span className='rounded-full bg-danger-soft px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-danger-fg'>
                          Rrezik
                        </span>
                      )}
                    </Box>
                    <Text className='text-sm text-secondary'>{w.text}</Text>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

/** A day's tone: red when a warning is dangerous, amber for any other. */
const dayTone = (day: FieldWeatherDay) =>
  day.warnings.some((w) => w.level === 'DANGER')
    ? 'danger'
    : day.warnings.length
      ? 'warning'
      : null;

/**
 * The hub's row for one site: its name, three chips ("Sot ☁ 14° 9°"),
 * tinted when the day brings a risk, then one line with the number of
 * warnings and the first one, which opens the full list. No location
 * yet: a button that opens the form.
 */
const CompactWeather = ({
  projectId,
  title,
  days,
  canSetLocation,
  className,
}: {
  projectId: number;
  title: string;
  /** null: the site has no location yet. */
  days: FieldWeatherDay[] | null;
  canSetLocation: boolean;
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  const warned = (days ?? []).filter((d) => d.warnings.length > 0);
  const warnings = warned.flatMap((d) =>
    d.warnings.map((w) => ({ ...w, day: dayName(d.date) })),
  );
  const first = warnings.find((w) => w.level === 'DANGER') ?? warnings[0];
  const danger = warnings.some((w) => w.level === 'DANGER');

  return (
    <Box className={cx('flex flex-col gap-2 py-3', className)}>
      <Box className='flex flex-wrap items-center gap-x-4 gap-y-2'>
        <Text className='flex min-w-0 items-center gap-1.5 text-sm font-semibold text-default sm:w-56'>
          <IconMapPin
            size={16}
            aria-hidden
            className='shrink-0 text-secondary'
          />
          <span className='truncate'>{title}</span>
        </Text>
        {days === null ? (
          canSetLocation && (
            <Button
              size='xs'
              variant='light'
              leftSection={<IconCurrentLocation size={14} aria-hidden />}
              onClick={() => setOpen((o) => !o)}
            >
              Vendos vendndodhjen për motin
            </Button>
          )
        ) : days.length === 0 ? (
          <Text className='text-sm text-secondary'>
            Moti nuk u ngarkua tani.
          </Text>
        ) : (
          <Box component='ul' className='flex flex-wrap gap-1.5'>
            {days.map((day) => {
              const KindIcon = KIND_ICONS[day.kind];
              const tone = dayTone(day);
              return (
                <Box
                  component='li'
                  key={day.date}
                  title={`${day.label} · ${day.rainMm} mm · ${day.gustMs} m/s`}
                  className={cx(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1',
                    tone ? TONE_SURFACE_CLASSES[tone] : 'bg-surface ring-line',
                  )}
                >
                  <span className='font-medium text-secondary'>
                    {dayName(day.date)}
                  </span>
                  <KindIcon
                    size={15}
                    aria-label={day.label}
                    className='text-default'
                  />
                  <span className='font-semibold tabular-nums text-default'>
                    {day.tMax}°
                  </span>
                  <span className='tabular-nums text-tertiary'>
                    {day.tMin}°
                  </span>
                </Box>
              );
            })}
          </Box>
        )}
        {first && (
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='flex min-h-[32px] min-w-0 items-center gap-1.5 rounded-lg px-2 text-xs hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:ml-auto'
          >
            <IconAlertTriangle
              size={15}
              aria-hidden
              className={cx(
                'shrink-0',
                danger ? 'text-danger-fg' : 'text-warning-fg',
              )}
            />
            <span className='font-semibold text-default'>
              {pluralize(warnings.length, 'rrezik', 'rreziqe')}
            </span>
            <span className='truncate text-secondary'>
              · {first.day}: {first.title}
            </span>
            <IconChevronDown
              size={14}
              aria-hidden
              className={cx(
                'shrink-0 text-tertiary transition-transform',
                open && 'rotate-180',
              )}
            />
          </UnstyledButton>
        )}
      </Box>
      {days === null
        ? canSetLocation && (
            <Collapse in={open}>
              <LocationForm projectId={projectId} projectTitle={title} />
            </Collapse>
          )
        : warned.length > 0 && (
            <Collapse in={open}>
              <WeatherAlerts days={warned} />
            </Collapse>
          )}
    </Box>
  );
};

const DayTile = ({ day }: { day: FieldWeatherDay }) => {
  const KindIcon = KIND_ICONS[day.kind];
  const danger = day.warnings.some((w) => w.level === 'DANGER');
  const tone = danger ? 'danger' : day.warnings.length ? 'warning' : null;
  return (
    <Box
      className={cx(
        'flex min-w-0 flex-col gap-1 rounded-xl p-3 ring-1',
        tone ? TONE_SURFACE_CLASSES[tone] : 'bg-surface ring-line',
      )}
    >
      <Text className='text-xs font-semibold text-secondary'>
        {dayName(day.date)}
      </Text>
      <Box className='flex items-center gap-2'>
        <KindIcon
          size={26}
          stroke={1.6}
          aria-hidden
          className='shrink-0 text-default'
        />
        <Text className='text-lg font-semibold tabular-nums text-default'>
          {day.tMax}°
          <span className='ml-1 text-sm font-normal text-tertiary'>
            {day.tMin}°
          </span>
        </Text>
      </Box>
      <Text className='truncate text-xs text-secondary'>{day.label}</Text>
      <Box className='flex flex-wrap gap-x-2 gap-y-0.5 text-xs tabular-nums text-secondary'>
        {day.rainMm > 0 && (
          <span className='inline-flex items-center gap-0.5'>
            <IconDroplet size={12} aria-hidden />
            {day.rainMm} mm
          </span>
        )}
        <span className='inline-flex items-center gap-0.5'>
          <IconWind size={12} aria-hidden />
          {day.gustMs} m/s
        </span>
      </Box>
    </Box>
  );
};

/** Sets the site's location: "here" (on site, by phone) or pasted. */
const LocationForm = ({
  projectId,
  projectTitle,
  className,
}: {
  projectId: number;
  projectTitle?: string;
  className?: string;
}) => {
  const save = useSaveFieldPlan();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const saveCoords = (lat: number, lng: number) =>
    save.mutate({
      projectId,
      siteLat: Math.round(lat * 1e6) / 1e6,
      siteLng: Math.round(lng * 1e6) / 1e6,
    });

  const useHere = () => {
    if (!navigator.geolocation) {
      setError('Ky shfletues nuk e jep vendndodhjen. Ngjitni koordinatat.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setError(null);
        saveCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setError('Vendndodhja nuk u mor. Ngjitni koordinatat nga Google Maps.');
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const submit = () => {
    const coords = parseCoords(text);
    if (!coords) {
      setError('Shkruani p.sh. «42.38, 20.43» (gjerësia, gjatësia).');
      return;
    }
    setError(null);
    saveCoords(coords.lat, coords.lng);
  };

  return (
    <Callout
      tone='info'
      icon={IconMapPin}
      title={
        projectTitle
          ? `${projectTitle}: vendosni vendndodhjen për motin`
          : 'Vendosni vendndodhjen e terrenit për motin'
      }
      className={className}
    >
      <Text className='text-sm text-secondary'>
        Një herë për projekt. Pastaj këtu shihet moti i 3 ditëve dhe
        paralajmërimet për fazën që po punohet.
      </Text>
      <Box className='mt-3 flex flex-col gap-2 sm:flex-row sm:items-start'>
        <Button
          variant='light'
          leftSection={<IconCurrentLocation size={18} aria-hidden />}
          loading={locating || (save.isPending && !text)}
          onClick={useHere}
        >
          Jam në terren tani
        </Button>
        <TextInput
          className='min-w-0 flex-1'
          aria-label='Koordinatat e terrenit'
          placeholder='Ose ngjitni koordinatat: 42.38, 20.43'
          value={text}
          error={error}
          onChange={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <Button
          variant='default'
          disabled={!text.trim()}
          loading={save.isPending && Boolean(text)}
          onClick={submit}
        >
          Ruaj
        </Button>
      </Box>
    </Callout>
  );
};

export default WeatherStrip;
