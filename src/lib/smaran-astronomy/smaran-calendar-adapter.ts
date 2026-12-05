/**
 * SMARAN (स्मरण) — Independent Calendar Engine Adapter (Gate 1)
 *
 * Implements `SmaranCalendarEngineAdapter` from `calendar-adapter-contract.ts`.
 * Strictly separates astronomical Panchang computation from festival/Ekadashi
 * observance rules and never infers `religiousTradition` from `observer`.
 */

import type { CalendarDay, Paksha } from "../calendar/types";
import type {
  CalendarEngineRequest,
  CalendarPanchangPayload,
  EngineValidityDiagnostic,
  RegionalCalendarSystem,
  ReligiousTradition,
  SmaranCalendarEngineAdapter,
} from "./calendar-adapter-contract";
import { computeLocalPanchangDay } from "./local-panchang-day";
import { localCivilMidnightToUtc, validateObserver } from "./local-sky";
import {
  SUPPORTED_MAX_YEAR,
  SUPPORTED_MIN_YEAR,
  utcToTerrestrialTime,
} from "./time-scales";
import { computeVedicMonths } from "./vedic-months";

export type AdapterErrorKind =
  | "invalid_input"
  | "unsupported_date"
  | "computation_error";

export type SafeAdapterResult =
  | { ok: true; payload: CalendarPanchangPayload }
  | { ok: false; errorKind: AdapterErrorKind; message: string };

function extractYearFromDateStr(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new RangeError(`Invalid YYYY-MM-DD civil date string: "${dateStr}"`);
  }
  return Number.parseInt(match[1]!, 10);
}

function selectRegionalMonthMeta(
  payload: CalendarPanchangPayload,
  system: RegionalCalendarSystem
): { vedicMonth: string; vedicMonthDevanagari: string; presidingDeity: string } {
  const { vedicMonths } = payload;
  if (system === "purnimanta") {
    return {
      vedicMonth: vedicMonths.purnimanta.vaishnavaName,
      vedicMonthDevanagari: vedicMonths.purnimanta.devanagari,
      presidingDeity: vedicMonths.purnimanta.deity,
    };
  }
  if (system === "tamil_solar") {
    return {
      vedicMonth: `${vedicMonths.solarRashi.tamilName} (${vedicMonths.solarRashi.name})`,
      vedicMonthDevanagari: vedicMonths.solarRashi.name,
      presidingDeity: vedicMonths.amanta.deity,
    };
  }
  return {
    vedicMonth: vedicMonths.amanta.vaishnavaName,
    vedicMonthDevanagari: vedicMonths.amanta.devanagari,
    presidingDeity: vedicMonths.amanta.deity,
  };
}

export class SmaranCalendarAdapter implements SmaranCalendarEngineAdapter {
  computePanchangForDay(request: CalendarEngineRequest): CalendarPanchangPayload {
    const validatedObserver = validateObserver(request.observer);
    // Validate civil date strictly (throws RangeError for impossible dates like 2026-02-30)
    localCivilMidnightToUtc(request.dateStr, validatedObserver.timezone);
    const year = extractYearFromDateStr(request.dateStr);

    const panchangDay = computeLocalPanchangDay(request.dateStr, validatedObserver);
    const vedicMonths = computeVedicMonths(request.dateStr, validatedObserver);

    const anchorUtc = panchangDay.sunriseUtc ?? panchangDay.anchorInstantUtc;
    const tt = utcToTerrestrialTime(anchorUtc);
    const withinSupportedRange =
      year >= SUPPORTED_MIN_YEAR && year <= SUPPORTED_MAX_YEAR;
    const polarFallbackApplied = panchangDay.anchorType === "solar_transit_fallback";

    const warnings: string[] = [];
    if (!withinSupportedRange) {
      warnings.push(
        `Date ${request.dateStr} is outside the supported ${SUPPORTED_MIN_YEAR}–${SUPPORTED_MAX_YEAR} range (Delta-T uncertainty ~${tt.deltaTUncertaintySeconds}s).`
      );
    } else if (tt.deltaTStatus === "predicted_long_term") {
      warnings.push(
        `Date ${request.dateStr} uses long-term predicted Delta-T (uncertainty ~${tt.deltaTUncertaintySeconds}s).`
      );
    }
    if (polarFallbackApplied) {
      warnings.push(
        `No sunrise at ${validatedObserver.latitude} deg on ${request.dateStr} (${panchangDay.daylightStatus}); anchored to solar transit.`
      );
    }

    const diagnostics: EngineValidityDiagnostic = {
      withinSupportedRange,
      deltaTStatus: tt.deltaTStatus,
      deltaTUncertaintySeconds: tt.deltaTUncertaintySeconds,
      polarFallbackApplied,
      warnings,
    };

    return {
      dateStr: request.dateStr,
      observer: validatedObserver,
      regionalCalendarSystem: request.regionalCalendarSystem,
      // Explicitly echoed unchanged; never inferred from observer
      religiousTradition: request.religiousTradition,
      panchangDay,
      vedicMonths,
      diagnostics,
    };
  }
}

export const smaranCalendarAdapter = new SmaranCalendarAdapter();

/**
 * Non-throwing wrapper returning explicit `invalid_input` / `unsupported_date` /
 * `computation_error` states without ever fabricating Panchang values.
 */
export function safeComputePanchangForDay(
  request: CalendarEngineRequest,
  options?: { rejectOutsideSupportedRange?: boolean }
): SafeAdapterResult {
  try {
    const payload = smaranCalendarAdapter.computePanchangForDay(request);
    if (
      options?.rejectOutsideSupportedRange &&
      !payload.diagnostics.withinSupportedRange
    ) {
      return {
        ok: false,
        errorKind: "unsupported_date",
        message:
          payload.diagnostics.warnings[0] ??
          `Date ${request.dateStr} is outside the supported 1900–2100 range.`,
      };
    }
    return { ok: true, payload };
  } catch (err) {
    if (err instanceof RangeError) {
      return {
        ok: false,
        errorKind: "invalid_input",
        message: err.message,
      };
    }
    return {
      ok: false,
      errorKind: "computation_error",
      message: err instanceof Error ? err.message : "Unknown astronomy calculation error",
    };
  }
}

/**
 * Maps pure astronomical `CalendarPanchangPayload` into the existing `CalendarDay`
 * contract WITHOUT implementing festival, Ekadashi Viddha, or Parana observance rules.
 */
export function mapPayloadToAstronomicalCalendarDay(
  payload: CalendarPanchangPayload,
  flags: {
    dayOfMonth: number;
    dayOfWeek: number;
    isCurrentMonth: boolean;
    isToday: boolean;
  }
): CalendarDay {
  const { tithiAtSunrise } = payload.panchangDay;
  const paksha: Paksha = tithiAtSunrise.paksha;
  const monthMeta = selectRegionalMonthMeta(payload, payload.regionalCalendarSystem);

  return {
    date: payload.dateStr,
    dayOfMonth: flags.dayOfMonth,
    dayOfWeek: flags.dayOfWeek,
    isCurrentMonth: flags.isCurrentMonth,
    isToday: flags.isToday,
    tithiNumber: tithiAtSunrise.tithiNumber,
    tithiName: tithiAtSunrise.name,
    tithiDevanagari: tithiAtSunrise.devanagari,
    paksha,
    vedicMonth: monthMeta.vedicMonth,
    vedicMonthDevanagari: monthMeta.vedicMonthDevanagari,
    presidingDeity: monthMeta.presidingDeity,
    // Observance rules are strictly separate from Panchang calculations in Gate 1
    festivals: [],
    isEkadashi: tithiAtSunrise.tithiNumber === 11,
    isMajorFestival: false,
    fastingType: "none",
  };
}

export type { ReligiousTradition };
