/**
 * SMARAN — Controlled Calendar Integration & Month Cache (Gate 1)
 *
 * Provides an isolated, reversible evaluation path comparing the legacy
 * `generateMonthCalendar` output against `SmaranCalendarAdapter`.
 *
 * - Default mode is ALWAYS `"legacy"`.
 * - Does NOT modify database schemas, historical user data, or production `/api/calendar`.
 * - Caches purely astronomical month payloads keyed by year, month, coordinates,
 *   elevation, timezone, and regional calendar system (NEVER religious tradition).
 */

import type {
  CalendarEngineRequest,
  CalendarPanchangPayload,
  RegionalCalendarSystem,
  ReligiousTradition,
} from "../smaran-astronomy/calendar-adapter-contract";
import type { GeodeticObserver } from "../smaran-astronomy/local-sky";
import { validateObserver } from "../smaran-astronomy/local-sky";
import {
  mapPayloadToAstronomicalCalendarDay,
  smaranCalendarAdapter,
} from "../smaran-astronomy/smaran-calendar-adapter";
import type { CalendarDay, MonthCalendarData, Paksha } from "./types";
import { formatUtcIsoDate, generateMonthCalendar } from "./vaishnava-calendar";

export type CalendarEngineMode = "legacy" | "smaran_shadow";

export interface CalendarDiscrepancyRecord {
  date: string;
  legacyTithiNumber: number;
  smaranTithiNumber: number;
  legacyPaksha: Paksha;
  smaranPaksha: Paksha;
  legacyVedicMonth: string;
  smaranVedicMonth: string;
  deltaTStatus: CalendarPanchangPayload["diagnostics"]["deltaTStatus"];
  polarFallbackApplied: boolean;
}

export interface ControlledCalendarEvaluation {
  /** Production calendar data (always returned unchanged from legacy engine in Gate 1). */
  production: MonthCalendarData;
  /** Active evaluation mode. */
  mode: CalendarEngineMode;
  /** Shadow astronomical days from `smaran-astronomy` (null when mode === "legacy"). */
  shadowDays: CalendarDay[] | null;
  /** Echoed religious tradition from request (never inferred or cached in astronomical keys). */
  religiousTradition: ReligiousTradition;
  /** Recorded differences between legacy synthetic Tithi/Month and SMARAN astronomical output. */
  discrepancies: CalendarDiscrepancyRecord[];
  /** Cache telemetry for this evaluation. */
  cacheHit: boolean;
  computeTimeMs: number;
}

interface MonthGridCacheEntry {
  key: string;
  /** Pure astronomical payloads ONLY (no religiousTradition or observance data). */
  payloads: Omit<CalendarPanchangPayload, "religiousTradition">[];
  days: CalendarDay[];
  createdAtMs: number;
}

const MAX_CACHE_ENTRIES = 64;
const monthAstroCache = new Map<string, MonthGridCacheEntry>();

export function resolveCalendarEngineMode(
  explicitMode?: CalendarEngineMode
): CalendarEngineMode {
  if (explicitMode) return explicitMode;
  const envMode = process.env.SMARAN_CALENDAR_ENGINE_MODE?.trim();
  if (envMode === "smaran_shadow") return "smaran_shadow";
  return "legacy";
}

export function buildAstronomicalMonthCacheKey(params: {
  year: number;
  month: number;
  observer: Required<GeodeticObserver>;
  regionalCalendarSystem: RegionalCalendarSystem;
}): string {
  const { year, month, observer, regionalCalendarSystem } = params;
  return [
    `${year}-${String(month).padStart(2, "0")}`,
    `lat=${observer.latitude.toFixed(6)}`,
    `lon=${observer.longitude.toFixed(6)}`,
    `elev=${observer.elevationMeters}`,
    `tz=${observer.timezone}`,
    `sys=${regionalCalendarSystem}`,
  ].join("|");
}

export function invalidateSmaranMonthCache(key?: string): void {
  if (key) {
    monthAstroCache.delete(key);
  } else {
    monthAstroCache.clear();
  }
}

export function getSmaranMonthCacheSize(): number {
  return monthAstroCache.size;
}

export function getSmaranMonthCacheStats(): {
  entries: number;
  maxEntries: number;
  estimatedBytes: number;
  keys: string[];
} {
  let estimatedBytes = 0;
  for (const entry of monthAstroCache.values()) {
    estimatedBytes += JSON.stringify(entry).length * 2;
  }
  return {
    entries: monthAstroCache.size,
    maxEntries: MAX_CACHE_ENTRIES,
    estimatedBytes,
    keys: Array.from(monthAstroCache.keys()),
  };
}

export function prewarmSmaranMonthCache(
  targets: Array<{
    year: number;
    month: number;
    observer: GeodeticObserver;
    regionalCalendarSystem: RegionalCalendarSystem;
  }>
): { warmed: number; totalMs: number } {
  const t0 = performance.now();
  let warmed = 0;
  for (const target of targets) {
    const validated = validateObserver(target.observer);
    const { cacheHit } = computeOrGetCachedAstroMonth({
      year: target.year,
      month: target.month,
      observer: validated,
      regionalCalendarSystem: target.regionalCalendarSystem,
      todayStr: `${target.year}-${String(target.month).padStart(2, "0")}-01`,
    });
    if (!cacheHit) warmed += 1;
  }
  return {
    warmed,
    totalMs: Number((performance.now() - t0).toFixed(2)),
  };
}

function computeOrGetCachedAstroMonth(params: {
  year: number;
  month: number;
  observer: Required<GeodeticObserver>;
  regionalCalendarSystem: RegionalCalendarSystem;
  todayStr: string;
  maxCacheEntries?: number;
}): { entry: MonthGridCacheEntry; cacheHit: boolean } {
  const {
    year,
    month,
    observer,
    regionalCalendarSystem,
    todayStr,
    maxCacheEntries = MAX_CACHE_ENTRIES,
  } = params;
  const key = buildAstronomicalMonthCacheKey({
    year,
    month,
    observer,
    regionalCalendarSystem,
  });

  const existing = monthAstroCache.get(key);
  if (existing) {
    // Refresh `isToday` dynamically without mutating cached astronomical fields
    const daysWithToday = existing.days.map((d) => ({
      ...d,
      isToday: d.date === todayStr,
    }));
    return {
      entry: { ...existing, days: daysWithToday },
      cacheHit: true,
    };
  }

  const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0));
  const startDayOfWeek = firstDayOfMonth.getUTCDay();
  const totalDaysInMonth = lastDayOfMonth.getUTCDate();
  const totalCells = startDayOfWeek + totalDaysInMonth > 35 ? 42 : 35;

  const payloads: Omit<CalendarPanchangPayload, "religiousTradition">[] = [];
  const days: CalendarDay[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(Date.UTC(year, month - 1, 1 - startDayOfWeek + i));
    const dateStr = formatUtcIsoDate(cellDate);
    const req: CalendarEngineRequest = {
      dateStr,
      observer,
      regionalCalendarSystem,
      // Placeholder not persisted in astronomical cache; caller's tradition is echoed outside cache
      religiousTradition: "generic_panchang",
    };
    const payload = smaranCalendarAdapter.computePanchangForDay(req);
    const { religiousTradition: _omitted, ...astroOnly } = payload;
    void _omitted;
    payloads.push(astroOnly);

    days.push(
      mapPayloadToAstronomicalCalendarDay(payload, {
        dayOfMonth: cellDate.getUTCDate(),
        dayOfWeek: cellDate.getUTCDay(),
        isCurrentMonth: cellDate.getUTCMonth() === month - 1,
        isToday: dateStr === todayStr,
      })
    );
  }

  while (monthAstroCache.size >= maxCacheEntries) {
    const oldestKey = monthAstroCache.keys().next().value;
    if (oldestKey !== undefined) {
      monthAstroCache.delete(oldestKey);
    } else {
      break;
    }
  }

  const entry: MonthGridCacheEntry = {
    key,
    payloads,
    days,
    createdAtMs: Date.now(),
  };
  monthAstroCache.set(key, entry);
  return { entry, cacheHit: false };
}

/**
 * Evaluates the Calendar month in an isolated, reversible path.
 * Always returns `production` from `generateMonthCalendar` unchanged.
 */
export function evaluateControlledCalendarMonth(params: {
  year: number;
  month: number;
  todayStr: string;
  observer: GeodeticObserver;
  regionalCalendarSystem: RegionalCalendarSystem;
  religiousTradition: ReligiousTradition;
  mode?: CalendarEngineMode;
  maxCacheEntries?: number;
}): ControlledCalendarEvaluation {
  const mode = resolveCalendarEngineMode(params.mode);
  const production = generateMonthCalendar(params.year, params.month, params.todayStr);

  if (mode === "legacy") {
    return {
      production,
      mode: "legacy",
      shadowDays: null,
      religiousTradition: params.religiousTradition,
      discrepancies: [],
      cacheHit: false,
      computeTimeMs: 0,
    };
  }

  const validatedObserver = validateObserver(params.observer);
  const t0 = performance.now();
  const { entry, cacheHit } = computeOrGetCachedAstroMonth({
    year: params.year,
    month: params.month,
    observer: validatedObserver,
    regionalCalendarSystem: params.regionalCalendarSystem,
    todayStr: params.todayStr,
    maxCacheEntries: params.maxCacheEntries,
  });
  const computeTimeMs = Number((performance.now() - t0).toFixed(2));

  const discrepancies: CalendarDiscrepancyRecord[] = [];
  for (let i = 0; i < production.days.length; i++) {
    const leg = production.days[i]!;
    const sm = entry.days[i]!;
    const payload = entry.payloads[i]!;
    if (
      leg.tithiNumber !== sm.tithiNumber ||
      leg.paksha !== sm.paksha ||
      leg.vedicMonth !== sm.vedicMonth
    ) {
      discrepancies.push({
        date: leg.date,
        legacyTithiNumber: leg.tithiNumber,
        smaranTithiNumber: sm.tithiNumber,
        legacyPaksha: leg.paksha,
        smaranPaksha: sm.paksha,
        legacyVedicMonth: leg.vedicMonth,
        smaranVedicMonth: sm.vedicMonth,
        deltaTStatus: payload.diagnostics.deltaTStatus,
        polarFallbackApplied: payload.diagnostics.polarFallbackApplied,
      });
    }
  }

  return {
    production,
    mode: "smaran_shadow",
    shadowDays: entry.days,
    religiousTradition: params.religiousTradition,
    discrepancies,
    cacheHit,
    computeTimeMs,
  };
}
