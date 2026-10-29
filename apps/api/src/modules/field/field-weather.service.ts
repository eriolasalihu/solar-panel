import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { FieldPhaseStatus, UserKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RawDay, toWeatherDay, WEATHER_DAYS } from './field-weather';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const DAILY = [
  'weather_code',
  'temperature_2m_min',
  'temperature_2m_max',
  'precipitation_sum',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
].join(',');
/** A forecast is fetched again after 3 hours. */
const FRESH_MS = 3 * 60 * 60 * 1000;
/** If Open-Meteo can't be reached, an older forecast is still shown. */
const STALE_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 8000;

type Daily = {
  time: string[];
  weather_code: number[];
  temperature_2m_min: number[];
  temperature_2m_max: number[];
  precipitation_sum: (number | null)[];
  precipitation_probability_max: (number | null)[];
  wind_speed_10m_max: number[];
  wind_gusts_10m_max: number[];
};

/** 'yyyy-MM-dd' in Kosovo, `offset` days from today. */
const kosovoDay = (offset: number) =>
  new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toLocaleDateString(
    'en-CA',
    { timeZone: 'Europe/Belgrade' },
  );

/**
 * Test mode, only on a developer's computer: WEATHER_DEMO=rain in .env
 * shows rain today and a storm tomorrow everywhere, so the warnings can be
 * seen without waiting for bad weather. Never on the live app.
 */
function demoForecast() {
  if (process.env.NODE_ENV === 'production') return null;
  if (process.env.WEATHER_DEMO !== 'rain') return null;
  const day = (offset: number, rest: Omit<RawDay, 'date'>): RawDay => ({
    date: kosovoDay(offset),
    ...rest,
  });
  return {
    at: Date.now(),
    days: [
      day(0, {
        code: 63,
        tMin: 9,
        tMax: 14,
        rainMm: 11,
        rainProb: 95,
        windMs: 5,
        gustMs: 9,
      }),
      day(1, {
        code: 95,
        tMin: 8,
        tMax: 15,
        rainMm: 6,
        rainProb: 80,
        windMs: 9,
        gustMs: 18,
      }),
      day(2, {
        code: 3,
        tMin: 6,
        tMax: 16,
        rainMm: 0,
        rainProb: 20,
        windMs: 4,
        gustMs: 8,
      }),
    ],
  };
}

// GET /field/projects/:id/weather (and the worker's /field/my/… copy): the
// site's next 3 days with warnings for the phases now running. Forecasts
// are kept in memory per site for 3 hours, so many screens cost one call.
@Injectable()
export class FieldWeatherService {
  private readonly logger = new Logger(FieldWeatherService.name);
  private readonly cache = new Map<string, { at: number; days: RawDay[] }>();

  constructor(private readonly prisma: PrismaService) {}

  async forProject(projectId: number, userId?: number) {
    if (userId !== undefined) await this.assertAssigned(projectId, userId);
    const plan = await this.prisma.fieldPlan.findUnique({
      where: { projectId },
      select: { siteLat: true, siteLng: true },
    });
    if (!plan) throw new NotFoundException('Projekti nuk ka plan terreni');
    const running = await this.prisma.fieldPhase.findMany({
      where: { projectId, status: FieldPhaseStatus.IN_PROGRESS },
      select: { phase: true },
    });
    const phases = running.map((r) => r.phase);
    if (plan.siteLat === null || plan.siteLng === null) {
      return { location: null, phases, days: [], fetchedAt: null };
    }
    const lat = Number(plan.siteLat);
    const lng = Number(plan.siteLng);
    const forecast = await this.forecast(lat, lng);
    return {
      location: { lat, lng },
      phases,
      days: forecast ? forecast.days.map((d) => toWeatherDay(d, phases)) : [],
      fetchedAt: forecast ? new Date(forecast.at).toISOString() : null,
    };
  }

  /** A field worker sees the weather of their own projects only. */
  private async assertAssigned(projectId: number, userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { kind: true },
    });
    if (user?.kind !== UserKind.FIELD_WORKER) return;
    const assigned = await this.prisma.fieldAssignment.findFirst({
      where: { projectId, userId },
      select: { id: true },
    });
    if (!assigned) throw new NotFoundException('Projekti nuk u gjet');
  }

  /** The cached forecast, refreshed after 3 h; null if none can be had. */
  private async forecast(lat: number, lng: number) {
    const demo = demoForecast();
    if (demo) return demo;
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < FRESH_MS) return cached;
    try {
      const days = await this.fetchDays(lat, lng);
      const entry = { at: Date.now(), days };
      this.cache.set(key, entry);
      return entry;
    } catch (error) {
      this.logger.warn(`Weather for ${key}: ${String(error)}`);
      return cached && Date.now() - cached.at < STALE_MS ? cached : null;
    }
  }

  private async fetchDays(lat: number, lng: number): Promise<RawDay[]> {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lng),
      daily: DAILY,
      wind_speed_unit: 'ms',
      timezone: 'Europe/Belgrade',
      forecast_days: String(WEATHER_DAYS),
    });
    const res = await fetch(`${FORECAST_URL}?${params}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { daily } = (await res.json()) as { daily: Daily };
    return daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i],
      tMin: daily.temperature_2m_min[i],
      tMax: daily.temperature_2m_max[i],
      rainMm: daily.precipitation_sum[i] ?? 0,
      rainProb: daily.precipitation_probability_max[i] ?? null,
      windMs: daily.wind_speed_10m_max[i],
      gustMs: daily.wind_gusts_10m_max[i],
    }));
  }
}
