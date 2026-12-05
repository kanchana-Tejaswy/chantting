/**
 * SMARAN — Ekadashi & Religious Observance Engine (Gate 3)
 *
 * Implements ONLY documented, provenance-backed Ekadashi & Parana rules
 * strictly separated from `src/lib/smaran-astronomy/`.
 *
 * - Never infers `religiousTradition` from `observer`.
 * - Keeps `generic_panchang` strictly separate from religious fasting instructions.
 * - Never invents unverified rules or fabricates sunrise during polar conditions.
 * - NOT wired into production `/api/calendar` in Gate 3.
 */

import type {
  RegionalCalendarSystem,
  ReligiousTradition,
} from "../smaran-astronomy/calendar-adapter-contract";
import { computeLocalPanchangDay, type LocalPanchangDayResult } from "../smaran-astronomy/local-panchang-day";
import { validateObserver, type GeodeticObserver } from "../smaran-astronomy/local-sky";
import {
  findElementTransitionsInWindow,
  getElongationAt,
  getTithiAt,
  type TithiElement,
} from "../smaran-astronomy/panchang-elements";
import {
  SUPPORTED_MAX_YEAR,
  SUPPORTED_MIN_YEAR,
  utcToTerrestrialTime,
} from "../smaran-astronomy/time-scales";
import { computeVedicMonths } from "../smaran-astronomy/vedic-months";
import { DOCUMENTED_TRADITION_CONFIGS } from "./observance-interface";
import type { FastingType } from "./types";

export type EkadashiUncertaintyStatus =
  | "none"
  | "polar_no_sunrise_fallback"
  | "predicted_long_term_delta_t"
  | "extrapolated_outside_supported_range"
  | "nakshatra_mahadvadashi_tradition_review"
  | "unsupported_tradition";

export interface ParanaCalculationResult {
  paranaDate: string;
  status: "standard_dvadashi" | "gauna_after_dvadashi" | "not_applicable" | "polar_fallback";
  windowStartUtc: Date | null;
  windowEndUtc: Date | null;
  windowStartLocal: string | null;
  windowEndLocal: string | null;
  hariVasaraEndUtc: Date | null;
  dvadashiEndUtc: Date | null;
  explanation: string;
}

export interface EkadashiObservanceDecision {
  observanceDate: string;
  tradition: ReligiousTradition | string;
  regionalCalendarSystem: RegionalCalendarSystem;
  ruleId: string;
  isEkadashiFastingDay: boolean;
  isAstronomicalEkadashiAtSunrise: boolean;
  isMahadvadashi: boolean;
  mahadvadashiType?: string;
  nakshatraMahadvadashiCandidate?: string;
  fastingType: FastingType;
  parana: ParanaCalculationResult;
  uncertaintyStatus: EkadashiUncertaintyStatus;
  explanation: string;
  provenance: string;
  calculationInputs: {
    timezone: string;
    sunriseUtc: Date | null;
    sunriseLocal: string | null;
    arunodayaUtc: Date | null;
    daylightStatus: LocalPanchangDayResult["daylightStatus"];
    tithiAtSunrise: Pick<TithiElement, "index1to30" | "tithiNumber" | "paksha" | "fullName">;
    tithiAtArunodaya: Pick<TithiElement, "index1to30" | "tithiNumber" | "paksha" | "fullName"> | null;
    prevDaySunriseTithiIndex: number;
    nextDaySunriseTithiIndex: number;
    nakshatraAtSunrise: string;
    vedicMonthLabel: string;
  };
}

const ARUNODAYA_MS = 96 * 60 * 1000; // 4 ghatikas = 96 minutes before sunrise

function shiftIsoDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatLocal(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function isEkadashiIndex(idx: number): boolean {
  return idx === 11 || idx === 26;
}

function isDvadashiIndex(idx: number): boolean {
  return idx === 12 || idx === 27;
}

function isDashamiIndex(idx: number): boolean {
  return idx === 10 || idx === 25;
}

function detectNakshatraMahadvadashiCandidate(
  tithiIndex1to30: number,
  nakshatraName: string
): string | undefined {
  if (tithiIndex1to30 !== 12) return undefined;
  if (nakshatraName === "Punarvasu") return "Jaya (Shukla Dvadashi + Punarvasu)";
  if (nakshatraName === "Shravana") return "Vijaya (Shukla Dvadashi + Shravana)";
  if (nakshatraName === "Rohini") return "Jayanti (Shukla Dvadashi + Rohini)";
  if (nakshatraName === "Pushya") return "Papanashini/Papankusha (Shukla Dvadashi + Pushya)";
  return undefined;
}

function hasPakshaVardhiniInFortnight(params: {
  anchorDateStr: string;
  observer: Required<GeodeticObserver>;
  isShukla: boolean;
  startOffsetDays: number;
}): boolean {
  const targetEndIdx = params.isShukla ? 15 : 30;
  let prevMatched = false;
  for (let offset = params.startOffsetDays; offset <= params.startOffsetDays + 4; offset++) {
    const dStr = shiftIsoDateStr(params.anchorDateStr, offset);
    const day = computeLocalPanchangDay(dStr, params.observer);
    const matched = day.tithiAtSunrise.index1to30 === targetEndIdx;
    if (matched && prevMatched) return true;
    prevMatched = matched;
  }
  return false;
}

function computeParanaForNextDay(params: {
  observanceDate: string;
  observer: Required<GeodeticObserver>;
  ekadashiIndex1to30: number; // 11 or 26
}): ParanaCalculationResult {
  const paranaDate = shiftIsoDateStr(params.observanceDate, 1);
  const paranaDay = computeLocalPanchangDay(paranaDate, params.observer);

  if (!paranaDay.sunriseUtc || !paranaDay.sunsetUtc) {
    return {
      paranaDate,
      status: "polar_fallback",
      windowStartUtc: null,
      windowEndUtc: null,
      windowStartLocal: null,
      windowEndLocal: null,
      hariVasaraEndUtc: null,
      dvadashiEndUtc: null,
      explanation: `No sunrise/sunset at ${params.observer.latitude} deg on ${paranaDate} (${paranaDay.daylightStatus}); standard Parana window cannot be computed without sunrise.`,
    };
  }

  const dvadashiIndex = params.ekadashiIndex1to30 + 1; // 12 or 27
  const searchStart = new Date(paranaDay.sunriseUtc.getTime() - 36 * 3600_000);
  const searchEnd = new Date(paranaDay.sunriseUtc.getTime() + 36 * 3600_000);

  const transitions = findElementTransitionsInWindow({
    angleDegFn: getElongationAt,
    totalSegments: 30,
    windowStartUtc: searchStart,
    windowEndUtc: searchEnd,
    buildValue: getTithiAt,
  });

  const dvadashiSpan = transitions.find((t) => t.value.index1to30 === dvadashiIndex);
  const daylightThirdMs =
    (paranaDay.sunsetUtc.getTime() - paranaDay.sunriseUtc.getTime()) / 3;
  const pratahEndUtc = new Date(paranaDay.sunriseUtc.getTime() + daylightThirdMs);

  if (!dvadashiSpan) {
    return {
      paranaDate,
      status: "gauna_after_dvadashi",
      windowStartUtc: paranaDay.sunriseUtc,
      windowEndUtc: pratahEndUtc,
      windowStartLocal: formatLocal(paranaDay.sunriseUtc, params.observer.timezone),
      windowEndLocal: formatLocal(pratahEndUtc, params.observer.timezone),
      hariVasaraEndUtc: null,
      dvadashiEndUtc: null,
      explanation: "Dvadashi ended before Parana sunrise window; Gauna Parana in early morning Pratah.",
    };
  }

  const dvadashiDurationMs =
    dvadashiSpan.endUtc.getTime() - dvadashiSpan.startUtc.getTime();
  const hariVasaraEndUtc = new Date(
    dvadashiSpan.startUtc.getTime() + dvadashiDurationMs * 0.25
  );

  const windowStartMs = Math.max(
    paranaDay.sunriseUtc.getTime(),
    hariVasaraEndUtc.getTime()
  );
  const windowEndMs = Math.min(
    dvadashiSpan.endUtc.getTime(),
    pratahEndUtc.getTime()
  );

  if (windowStartMs >= dvadashiSpan.endUtc.getTime() || windowStartMs >= windowEndMs) {
    return {
      paranaDate,
      status: "gauna_after_dvadashi",
      windowStartUtc: paranaDay.sunriseUtc,
      windowEndUtc: pratahEndUtc,
      windowStartLocal: formatLocal(paranaDay.sunriseUtc, params.observer.timezone),
      windowEndLocal: formatLocal(pratahEndUtc, params.observer.timezone),
      hariVasaraEndUtc,
      dvadashiEndUtc: dvadashiSpan.endUtc,
      explanation:
        "Hari-vasara or Dvadashi ends before a standard Pratah overlap; Gauna Parana window applied.",
    };
  }

  const windowStartUtc = new Date(windowStartMs);
  const windowEndUtc = new Date(windowEndMs);
  return {
    paranaDate,
    status: "standard_dvadashi",
    windowStartUtc,
    windowEndUtc,
    windowStartLocal: formatLocal(windowStartUtc, params.observer.timezone),
    windowEndLocal: formatLocal(windowEndUtc, params.observer.timezone),
    hariVasaraEndUtc,
    dvadashiEndUtc: dvadashiSpan.endUtc,
    explanation:
      "Standard Dvadashi Parana after local sunrise and after first quarter of Dvadashi (Hari-vasara), before Dvadashi end / Pratah end.",
  };
}

export function evaluateEkadashiObservance(params: {
  dateStr: string;
  observer: GeodeticObserver;
  regionalCalendarSystem: RegionalCalendarSystem;
  tradition: ReligiousTradition | string;
}): EkadashiObservanceDecision {
  const validatedObserver = validateObserver(params.observer);
  const today = computeLocalPanchangDay(params.dateStr, validatedObserver);
  const prevDay = computeLocalPanchangDay(
    shiftIsoDateStr(params.dateStr, -1),
    validatedObserver
  );
  const nextDay = computeLocalPanchangDay(
    shiftIsoDateStr(params.dateStr, 1),
    validatedObserver
  );
  const vedicMonths = computeVedicMonths(params.dateStr, validatedObserver);

  const year = Number.parseInt(params.dateStr.slice(0, 4), 10);
  const tt = utcToTerrestrialTime(today.anchorInstantUtc);

  const arunodayaUtc = today.sunriseUtc
    ? new Date(today.sunriseUtc.getTime() - ARUNODAYA_MS)
    : null;
  const tithiAtArunodaya = arunodayaUtc ? getTithiAt(arunodayaUtc) : null;

  const t0 = today.tithiAtSunrise;
  const tPrev = prevDay.tithiAtSunrise;
  const tNext = nextDay.tithiAtSunrise;
  const isAstroEkadashi = isEkadashiIndex(t0.index1to30);

  const vedicMonthLabel =
    params.regionalCalendarSystem === "purnimanta"
      ? vedicMonths.purnimanta.vaishnavaName
      : params.regionalCalendarSystem === "tamil_solar"
        ? vedicMonths.solarRashi.tamilName
        : vedicMonths.amanta.vaishnavaName;

  const baseInputs: EkadashiObservanceDecision["calculationInputs"] = {
    timezone: validatedObserver.timezone,
    sunriseUtc: today.sunriseUtc,
    sunriseLocal: today.sunriseLocal,
    arunodayaUtc,
    daylightStatus: today.daylightStatus,
    tithiAtSunrise: {
      index1to30: t0.index1to30,
      tithiNumber: t0.tithiNumber,
      paksha: t0.paksha,
      fullName: t0.fullName,
    },
    tithiAtArunodaya: tithiAtArunodaya
      ? {
          index1to30: tithiAtArunodaya.index1to30,
          tithiNumber: tithiAtArunodaya.tithiNumber,
          paksha: tithiAtArunodaya.paksha,
          fullName: tithiAtArunodaya.fullName,
        }
      : null,
    prevDaySunriseTithiIndex: tPrev.index1to30,
    nextDaySunriseTithiIndex: tNext.index1to30,
    nakshatraAtSunrise: today.nakshatraAtSunrise.name,
    vedicMonthLabel,
  };

  let uncertaintyStatus: EkadashiUncertaintyStatus = "none";
  if (year < SUPPORTED_MIN_YEAR || year > SUPPORTED_MAX_YEAR) {
    uncertaintyStatus = "extrapolated_outside_supported_range";
  } else if (today.sunriseUtc === null) {
    uncertaintyStatus = "polar_no_sunrise_fallback";
  } else if (tt.deltaTStatus === "predicted_long_term") {
    uncertaintyStatus = "predicted_long_term_delta_t";
  }

  const noParana: ParanaCalculationResult = {
    paranaDate: shiftIsoDateStr(params.dateStr, 1),
    status: "not_applicable",
    windowStartUtc: null,
    windowEndUtc: null,
    windowStartLocal: null,
    windowEndLocal: null,
    hariVasaraEndUtc: null,
    dvadashiEndUtc: null,
    explanation: "Not an Ekadashi fasting day for this tradition.",
  };

  // Explicit unsupported tradition check
  if (
    !(params.tradition in DOCUMENTED_TRADITION_CONFIGS)
  ) {
    return {
      observanceDate: params.dateStr,
      tradition: params.tradition,
      regionalCalendarSystem: params.regionalCalendarSystem,
      ruleId: "unsupported_tradition",
      isEkadashiFastingDay: false,
      isAstronomicalEkadashiAtSunrise: isAstroEkadashi,
      isMahadvadashi: false,
      fastingType: "none",
      parana: noParana,
      uncertaintyStatus: "unsupported_tradition",
      explanation: `Tradition "${params.tradition}" has no documented observance rules in SMARAN.`,
      provenance: "None",
      calculationInputs: baseInputs,
    };
  }

  const tradition = params.tradition as ReligiousTradition;
  const config = DOCUMENTED_TRADITION_CONFIGS[tradition];

  // 1. Generic Panchang: NEVER issues religious fasting recommendations
  if (tradition === "generic_panchang") {
    return {
      observanceDate: params.dateStr,
      tradition,
      regionalCalendarSystem: params.regionalCalendarSystem,
      ruleId: "generic_astronomical_udaya_only",
      isEkadashiFastingDay: false,
      isAstronomicalEkadashiAtSunrise: isAstroEkadashi,
      isMahadvadashi: false,
      fastingType: "none",
      parana: noParana,
      uncertaintyStatus,
      explanation: isAstroEkadashi
        ? `Astronomical Ekadashi (${t0.fullName}) is active at sunrise, but generic_panchang does not issue religious fasting instructions.`
        : `Astronomical Udaya Tithi is ${t0.fullName}; no religious fasting instruction issued.`,
      provenance: config.provenance,
      calculationInputs: baseInputs,
    };
  }

  // 2. Smarta: Udaya Tithi (Ekadashi at local sunrise)
  if (tradition === "smarta") {
    if (isAstroEkadashi) {
      const parana = computeParanaForNextDay({
        observanceDate: params.dateStr,
        observer: validatedObserver,
        ekadashiIndex1to30: t0.index1to30,
      });
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "smarta_udaya_tithi_ekadashi",
        isEkadashiFastingDay: true,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: false,
        fastingType: "ekadashi",
        parana,
        uncertaintyStatus,
        explanation: `Smarta Udaya Tithi rule: ${t0.fullName} is active at local sunrise.`,
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    return {
      observanceDate: params.dateStr,
      tradition,
      regionalCalendarSystem: params.regionalCalendarSystem,
      ruleId: "smarta_non_ekadashi_day",
      isEkadashiFastingDay: false,
      isAstronomicalEkadashiAtSunrise: false,
      isMahadvadashi: false,
      fastingType: "none",
      parana: noParana,
      uncertaintyStatus,
      explanation: `Udaya Tithi at local sunrise is ${t0.fullName}, not Ekadashi.`,
      provenance: config.provenance,
      calculationInputs: baseInputs,
    };
  }

  // 3. Vaishnava traditions (gaudiya_vaishnava, iskcon, vaishnava_general)
  // Missing sunrise guard: cannot evaluate Arunodaya without sunrise
  if (!today.sunriseUtc || !arunodayaUtc || !tithiAtArunodaya) {
    return {
      observanceDate: params.dateStr,
      tradition,
      regionalCalendarSystem: params.regionalCalendarSystem,
      ruleId: "vaishnava_polar_no_sunrise",
      isEkadashiFastingDay: false,
      isAstronomicalEkadashiAtSunrise: isAstroEkadashi,
      isMahadvadashi: false,
      fastingType: "none",
      parana: noParana,
      uncertaintyStatus: "polar_no_sunrise_fallback",
      explanation: `No local sunrise on ${params.dateStr} (${today.daylightStatus}); Arunodaya cannot be computed without fabricating a sunrise.`,
      provenance: config.provenance,
      calculationInputs: baseInputs,
    };
  }

  // Case A: Ekadashi at sunrise today
  if (isAstroEkadashi) {
    // Unmilani Mahadvadashi: Ekadashi spans two consecutive sunrises
    if (tNext.index1to30 === t0.index1to30) {
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_unmilani_first_day_skipped",
        isEkadashiFastingDay: false,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: false,
        fastingType: "none",
        parana: noParana,
        uncertaintyStatus,
        explanation:
          "Ekadashi spans two consecutive sunrises; Vaishnava fasting shifts to the second day (Unmilani Mahadvadashi).",
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    if (tPrev.index1to30 === t0.index1to30) {
      const parana = computeParanaForNextDay({
        observanceDate: params.dateStr,
        observer: validatedObserver,
        ekadashiIndex1to30: t0.index1to30,
      });
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_unmilani_mahadvadashi",
        isEkadashiFastingDay: true,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: true,
        mahadvadashiType: "Unmilani",
        fastingType: "ekadashi",
        parana,
        uncertaintyStatus,
        explanation:
          "Unmilani Mahadvadashi: second sunrise of a two-sunrise Ekadashi observed as fasting day.",
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    // Trisprisha Mahadvadashi: Ekadashi at sunrise today, Trayodashi+ at sunrise tomorrow
    if (tNext.index1to30 >= t0.index1to30 + 2 || (t0.index1to30 === 26 && tNext.index1to30 >= 28)) {
      const parana = computeParanaForNextDay({
        observanceDate: params.dateStr,
        observer: validatedObserver,
        ekadashiIndex1to30: t0.index1to30,
      });
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_trisprisha_mahadvadashi",
        isEkadashiFastingDay: true,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: true,
        mahadvadashiType: "Trisprisha",
        fastingType: "ekadashi",
        parana,
        uncertaintyStatus,
        explanation:
          "Trisprisha Mahadvadashi: Ekadashi, Dvadashi, and Trayodashi touch this single sunrise-to-sunrise day.",
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    // Dashami-viddha check at Arunodaya (sunrise - 96 min)
    if (isDashamiIndex(tithiAtArunodaya.index1to30)) {
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_dashami_viddha_shift_to_dvadashi",
        isEkadashiFastingDay: false,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: false,
        fastingType: "none",
        parana: noParana,
        uncertaintyStatus,
        explanation: `Dashami-viddha Ekadashi: ${tithiAtArunodaya.fullName} is still active at Arunodaya (sunrise - 96 min); Vaishnava fasting shifts to Dvadashi tomorrow.`,
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    // Paksha-vardhini Mahadvadashi: Purnima (15) or Amavasya (30) spans two sunrises in this fortnight
    if (
      hasPakshaVardhiniInFortnight({
        anchorDateStr: params.dateStr,
        observer: validatedObserver,
        isShukla: t0.index1to30 === 11,
        startOffsetDays: 2,
      })
    ) {
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_paksha_vardhini_shift_to_dvadashi",
        isEkadashiFastingDay: false,
        isAstronomicalEkadashiAtSunrise: true,
        isMahadvadashi: false,
        fastingType: "none",
        parana: noParana,
        uncertaintyStatus,
        explanation:
          "Paksha-vardhini Mahadvadashi: Purnima/Amavasya spans two sunrises later in this fortnight; Vaishnava fasting shifts to Dvadashi tomorrow.",
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    const nextCandidate = detectNakshatraMahadvadashiCandidate(
      tNext.index1to30,
      nextDay.nakshatraAtSunrise.name
    );

    const parana = computeParanaForNextDay({
      observanceDate: params.dateStr,
      observer: validatedObserver,
      ekadashiIndex1to30: t0.index1to30,
    });
    return {
      observanceDate: params.dateStr,
      tradition,
      regionalCalendarSystem: params.regionalCalendarSystem,
      ruleId: "vaishnava_shuddha_ekadashi",
      isEkadashiFastingDay: true,
      isAstronomicalEkadashiAtSunrise: true,
      isMahadvadashi: false,
      nakshatraMahadvadashiCandidate: nextCandidate,
      fastingType: "ekadashi",
      parana,
      uncertaintyStatus:
        nextCandidate && uncertaintyStatus === "none"
          ? "nakshatra_mahadvadashi_tradition_review"
          : uncertaintyStatus,
      explanation: nextCandidate
        ? `Shuddha Ekadashi at sunrise; tomorrow's Shukla Dvadashi coincides with ${nextCandidate} (flagged for tradition-specific Mahadvadashi review).`
        : `Shuddha Ekadashi: ${t0.fullName} is free of Dashami contamination at Arunodaya and active at local sunrise.`,
      provenance: config.provenance,
      calculationInputs: baseInputs,
    };
  }

  // Case B: Dvadashi at sunrise today — check if fasting shifted from yesterday's Dashami-viddha, Paksha-vardhini, or Kshaya Ekadashi
  if (isDvadashiIndex(t0.index1to30)) {
    const prevEkadashiIdx = t0.index1to30 - 1;
    const prevArunodayaUtc = prevDay.sunriseUtc
      ? new Date(prevDay.sunriseUtc.getTime() - ARUNODAYA_MS)
      : null;
    const prevArunodayaTithi = prevArunodayaUtc ? getTithiAt(prevArunodayaUtc) : null;

    const shiftedFromViddha =
      tPrev.index1to30 === prevEkadashiIdx &&
      prevArunodayaTithi !== null &&
      isDashamiIndex(prevArunodayaTithi.index1to30);

    const pakshaVardhini =
      tPrev.index1to30 === prevEkadashiIdx &&
      hasPakshaVardhiniInFortnight({
        anchorDateStr: params.dateStr,
        observer: validatedObserver,
        isShukla: t0.index1to30 === 12,
        startOffsetDays: 1,
      });

    const kshayaEkadashi = isDashamiIndex(tPrev.index1to30);
    const todayCandidate = detectNakshatraMahadvadashiCandidate(
      t0.index1to30,
      today.nakshatraAtSunrise.name
    );

    if (shiftedFromViddha || pakshaVardhini || kshayaEkadashi) {
      const isVanjuli = tNext.index1to30 === t0.index1to30;
      const parana = computeParanaForNextDay({
        observanceDate: params.dateStr,
        observer: validatedObserver,
        ekadashiIndex1to30: prevEkadashiIdx,
      });

      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: pakshaVardhini
          ? "vaishnava_paksha_vardhini_mahadvadashi"
          : isVanjuli
            ? "vaishnava_vanjuli_mahadvadashi"
            : shiftedFromViddha
              ? "vaishnava_viddha_shifted_dvadashi"
              : "vaishnava_kshaya_ekadashi_on_dvadashi",
        isEkadashiFastingDay: true,
        isAstronomicalEkadashiAtSunrise: false,
        isMahadvadashi: pakshaVardhini || isVanjuli || shiftedFromViddha,
        mahadvadashiType: pakshaVardhini
          ? "Paksha-vardhini"
          : isVanjuli
            ? "Vanjuli"
            : shiftedFromViddha
              ? "Atirikta/Viddha-Dvadashi"
              : "Kshaya-Dvadashi",
        nakshatraMahadvadashiCandidate: todayCandidate,
        fastingType: "ekadashi",
        parana,
        uncertaintyStatus,
        explanation: pakshaVardhini
          ? "Paksha-vardhini Mahadvadashi: Purnima/Amavasya spans two sunrises in this fortnight; fasting observed on Dvadashi."
          : isVanjuli
            ? "Vanjuli Mahadvadashi: shifted fasting on Dvadashi spanning two sunrises."
            : shiftedFromViddha
              ? "Fasting shifted to Dvadashi due to Dashami contamination at Arunodaya yesterday."
              : "Ekadashi was Kshaya (no sunrise touch yesterday); fasting observed on Dvadashi.",
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }

    if (todayCandidate) {
      return {
        observanceDate: params.dateStr,
        tradition,
        regionalCalendarSystem: params.regionalCalendarSystem,
        ruleId: "vaishnava_nakshatra_mahadvadashi_candidate",
        isEkadashiFastingDay: false,
        isAstronomicalEkadashiAtSunrise: false,
        isMahadvadashi: false,
        nakshatraMahadvadashiCandidate: todayCandidate,
        fastingType: "none",
        parana: noParana,
        uncertaintyStatus:
          uncertaintyStatus === "none"
            ? "nakshatra_mahadvadashi_tradition_review"
            : uncertaintyStatus,
        explanation: `Shukla Dvadashi coincides with ${todayCandidate}; flagged for tradition-specific Mahadvadashi review without overriding Shuddha Ekadashi.`,
        provenance: config.provenance,
        calculationInputs: baseInputs,
      };
    }
  }

  return {
    observanceDate: params.dateStr,
    tradition,
    regionalCalendarSystem: params.regionalCalendarSystem,
    ruleId: "vaishnava_non_ekadashi_day",
    isEkadashiFastingDay: false,
    isAstronomicalEkadashiAtSunrise: false,
    isMahadvadashi: false,
    fastingType: "none",
    parana: noParana,
    uncertaintyStatus,
    explanation: `Udaya Tithi is ${t0.fullName}; not an Ekadashi or shifted Mahadvadashi fasting day.`,
    provenance: config.provenance,
    calculationInputs: baseInputs,
  };
}
