/**
 * SMARAN (स्मरण) — Production Calendar Adapter Contract (Days 81–90)
 *
 * STATUS: Contract definition ONLY. Not wired into `src/lib/calendar/` or UI.
 *
 * Design Guarantees:
 * 1. Preserves existing `CalendarDay` / `MonthCalendarData` consumer shapes.
 * 2. Preserves all database schemas and historical user Sādhana/Satsang records.
 * 3. Keeps `regionalCalendarSystem` strictly independent from `religiousTradition`.
 * 4. Never infers `religiousTradition` from `observer.latitude`, `longitude`, or `timezone`.
 * 5. Keeps Panchang astronomy strictly separate from festival & Ekadashi observance rules.
 */

import type { GeodeticObserver } from "./local-sky";
import type { LocalPanchangDayResult } from "./local-panchang-day";
import type { VedicMonthResult } from "./vedic-months";

export type RegionalCalendarSystem = "amanta" | "purnimanta" | "tamil_solar";

export type ReligiousTradition =
  | "gaudiya_vaishnava"
  | "iskcon"
  | "vaishnava_general"
  | "smarta"
  | "generic_panchang";

export interface CalendarEngineRequest {
  /** Civil date in YYYY-MM-DD format. */
  dateStr: string;
  /** Explicit user-selected observer location and IANA timezone. */
  observer: GeodeticObserver;
  /** Explicit user-selected regional month/solar convention (independent of tradition). */
  regionalCalendarSystem: RegionalCalendarSystem;
  /**
   * Explicit user-selected religious tradition for downstream observance layers.
   * Must NEVER be inferred from `observer`.
   */
  religiousTradition: ReligiousTradition;
}

export interface EngineValidityDiagnostic {
  withinSupportedRange: boolean;
  deltaTStatus:
    | "historical_measured_fit"
    | "predicted_near_term"
    | "predicted_long_term"
    | "extrapolated_outside_range";
  deltaTUncertaintySeconds: number;
  polarFallbackApplied: boolean;
  warnings: readonly string[];
}

export interface CalendarPanchangPayload {
  dateStr: string;
  observer: Required<GeodeticObserver>;
  regionalCalendarSystem: RegionalCalendarSystem;
  /** Echoed unchanged from request; never mutated or inferred by astronomy layer. */
  religiousTradition: ReligiousTradition;
  panchangDay: LocalPanchangDayResult;
  vedicMonths: VedicMonthResult;
  diagnostics: EngineValidityDiagnostic;
}

export interface SmaranCalendarEngineAdapter {
  /**
   * Computes pure astronomical Panchang and Vedic month metadata for one civil day.
   * Throws `RangeError` for invalid dates, coordinates, or IANA timezones.
   */
  computePanchangForDay(request: CalendarEngineRequest): CalendarPanchangPayload;
}
