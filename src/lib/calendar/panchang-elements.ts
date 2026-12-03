/**
 * SMARAN (स्मरण) — Astronomical Panchang Elements (Panchanga)
 *
 * Computes the five classical Panchang limbs deterministically for any
 * geographic observer `(latitude, longitude, elevationMeters, timezone)` and
 * civil date:
 *   1. Tithi (1..30) + exact transition timestamps
 *   2. Vara (weekday, sunrise-to-sunrise & civil)
 *   3. Nakshatra (1..27) + exact transition timestamps
 *   4. Yoga (1..27) + exact transition timestamps
 *   5. Karana (1..60 / 11 types) + exact transition timestamps
 *
 * All transition instants are computed by scanning and bisecting continuous
 * astronomical functions, never estimated from daily snapshots.
 * Astronomical UTC timestamps are preserved separately from local display dates.
 *
 * IMPORTANT: Purely astronomical. Contains NO festival, Ekadashi, or Parana rules.
 */

import {
  findEclipticCrossing,
  getAstronomicalTithiAt,
  getLocalSunriseSunset,
  getMoonSunElongationDeg,
  localCivilMidnightToUtc,
  normalizeDegrees,
  signedAngleDiffDeg,
  type AstronomicalTithi,
  type GeographicObserver,
  type SunriseSunsetConvention,
} from "./astronomy-adapter";
import {
  getSiderealMoonLongitude,
  getSiderealNakshatraAt,
  getSiderealSunLongitude,
  NAKSHATRA_NAMES,
} from "./lahiri-ayanamsa";

export const VARA_NAMES = [
  { index: 0, name: "Ravivara", english: "Sunday", sanskrit: "रविवार" },
  { index: 1, name: "Somavara", english: "Monday", sanskrit: "सोमवार" },
  { index: 2, name: "Mangalavara", english: "Tuesday", sanskrit: "मंगलवार" },
  { index: 3, name: "Budhavara", english: "Wednesday", sanskrit: "बुधवार" },
  { index: 4, name: "Guruvara", english: "Thursday", sanskrit: "गुरुवार" },
  { index: 5, name: "Shukravara", english: "Friday", sanskrit: "शुक्रवार" },
  { index: 6, name: "Shanivara", english: "Saturday", sanskrit: "शनिवार" },
] as const;

export const YOGA_NAMES = [
  "Vishkambha",
  "Priti",
  "Ayushman",
  "Saubhagya",
  "Shobhana",
  "Atiganda",
  "Sukarma",
  "Dhriti",
  "Shula",
  "Ganda",
  "Vriddhi",
  "Dhruva",
  "Vyaghata",
  "Harshana",
  "Vajra",
  "Siddhi",
  "Vyatipata",
  "Variyana",
  "Parigha",
  "Shiva",
  "Siddha",
  "Sadhya",
  "Shubha",
  "Shukla",
  "Brahma",
  "Indra",
  "Vaidhriti",
] as const;

export const REPEATING_KARANAS = [
  "Bava",
  "Balava",
  "Kaulava",
  "Taitila",
  "Garaja",
  "Vanija",
  "Vishti",
] as const;

export type KaranaName =
  | "Kimstughna"
  | (typeof REPEATING_KARANAS)[number]
  | "Shakuni"
  | "Chatushpada"
  | "Naga";

export interface AstronomicalYoga {
  index1to27: number;
  name: (typeof YOGA_NAMES)[number];
  sumLongitudeDeg: number;
}

export interface AstronomicalKarana {
  index1to60: number;
  name: KaranaName;
  isFixed: boolean;
  elongationDeg: number;
}

export interface PanchangTransition<T> {
  value: T;
  start: Date;
  end: Date;
}

export interface DailyAstronomicalPanchang {
  /** Civil YYYY-MM-DD date in `observer.timezone`. */
  date: string;
  timezone: string;
  observer: GeographicObserver;
  /** Local civil midnight UTC instant [start, end). */
  civilDayStartUtc: Date;
  civilDayEndUtc: Date;
  /** Local sunrise and sunset UTC instants (null only in polar day/night). */
  sunrise: Date | null;
  sunset: Date | null;
  sunriseConvention: SunriseSunsetConvention;
  /** Vara (weekday) anchored to civil date / sunrise. */
  vara: (typeof VARA_NAMES)[number];
  /** Primary Tithi active at local sunrise (or local noon if polar). */
  tithiAtSunrise: AstronomicalTithi;
  /** All Tithis overlapping the civil day [civilDayStartUtc, civilDayEndUtc), with exact transition instants. */
  tithisInCivilDay: PanchangTransition<AstronomicalTithi>[];
  /** Primary Nakshatra active at local sunrise. */
  nakshatraAtSunrise: ReturnType<typeof getSiderealNakshatraAt>;
  /** All Nakshatras overlapping the civil day, with exact transition instants. */
  nakshatrasInCivilDay: PanchangTransition<{ index1to27: number; name: (typeof NAKSHATRA_NAMES)[number] }>[];
  /** Primary Yoga active at local sunrise. */
  yogaAtSunrise: AstronomicalYoga;
  /** All Yogas overlapping the civil day, with exact transition instants. */
  yogasInCivilDay: PanchangTransition<AstronomicalYoga>[];
  /** Primary Karana active at local sunrise. */
  karanaAtSunrise: AstronomicalKarana;
  /** All Karanas overlapping the civil day, with exact transition instants. */
  karanasInCivilDay: PanchangTransition<AstronomicalKarana>[];
}

const SPAN_27 = 360 / 27; // 13 deg 20 min

/**
 * Sum of sidereal Sun and sidereal Moon longitudes in [0, 360) for Yoga calculation.
 */
export function getSiderealSunMoonSumDeg(date: Date): number {
  return normalizeDegrees(getSiderealSunLongitude(date) + getSiderealMoonLongitude(date));
}

export function getAstronomicalYogaAt(date: Date): AstronomicalYoga {
  const sumLongitudeDeg = getSiderealSunMoonSumDeg(date);
  const zeroBased = Math.floor(sumLongitudeDeg / SPAN_27) % 27;
  return {
    index1to27: zeroBased + 1,
    name: YOGA_NAMES[zeroBased]!,
    sumLongitudeDeg,
  };
}

export function getAstronomicalKaranaAt(date: Date): AstronomicalKarana {
  const elongationDeg = getMoonSunElongationDeg(date);
  const zeroBased = Math.floor(elongationDeg / 6) % 60; // 0..59
  const index1to60 = zeroBased + 1;

  let name: KaranaName;
  let isFixed = false;

  if (index1to60 === 1) {
    name = "Kimstughna";
    isFixed = true;
  } else if (index1to60 === 58) {
    name = "Shakuni";
    isFixed = true;
  } else if (index1to60 === 59) {
    name = "Chatushpada";
    isFixed = true;
  } else if (index1to60 === 60) {
    name = "Naga";
    isFixed = true;
  } else {
    name = REPEATING_KARANAS[(index1to60 - 2) % 7]!;
  }

  return {
    index1to60,
    name,
    isFixed,
    elongationDeg,
  };
}

/**
 * Generic helper that finds all segments of a monotonic angular division
 * (`totalSegments` equal divisions of 360 deg) overlapping [windowStart, windowEnd).
 */
function findSegmentsInWindow<T>(params: {
  angleDegFn: (date: Date) => number;
  totalSegments: number;
  windowStart: Date;
  windowEnd: Date;
  buildValue: (segmentZeroBased: number, midInstant: Date) => T;
}): PanchangTransition<T>[] {
  const { angleDegFn, totalSegments, windowStart, windowEnd, buildValue } = params;
  const spanDeg = 360 / totalSegments;
  const startMs = windowStart.getTime();
  const endMs = windowEnd.getTime();
  const stepMs = 30 * 60 * 1000; // 30-minute scan resolution handles even shortest Karanas (~10h)

  // Collect crossing instants in [startMs - 40h, endMs + 40h] so the enclosing
  // start and end of the first and last segment are exact.
  const scanStart = startMs - 40 * 3600 * 1000;
  const scanEnd = endMs + 40 * 3600 * 1000;

  interface Boundary {
    instant: Date;
    enteringSegment: number;
  }
  const boundaries: Boundary[] = [];

  let prevT = scanStart;
  let prevAngle = angleDegFn(new Date(prevT));
  let prevSeg = Math.floor(prevAngle / spanDeg) % totalSegments;

  for (let t = scanStart + stepMs; t <= scanEnd; t += stepMs) {
    const curAngle = angleDegFn(new Date(t));
    const curSeg = Math.floor(curAngle / spanDeg) % totalSegments;

    if (curSeg !== prevSeg) {
      // Handle wrap-around or multi-segment jump (rare at 30m step, max ~0.8 deg)
      const targetDeg = normalizeDegrees(curSeg * spanDeg);
      const d1 = signedAngleDiffDeg(prevAngle, targetDeg);
      const d2 = signedAngleDiffDeg(curAngle, targetDeg);
      if (d1 <= 0 && d2 >= 0) {
        const instant = findEclipticCrossing(angleDegFn, targetDeg, prevT, t);
        boundaries.push({ instant, enteringSegment: curSeg });
      }
    }

    prevT = t;
    prevAngle = curAngle;
    prevSeg = curSeg;
  }

  const results: PanchangTransition<T>[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const bStart = boundaries[i]!;
    const bEnd = boundaries[i + 1]!;
    if (bEnd.instant.getTime() > startMs && bStart.instant.getTime() < endMs) {
      const midInstant = new Date((bStart.instant.getTime() + bEnd.instant.getTime()) / 2);
      results.push({
        value: buildValue(bStart.enteringSegment, midInstant),
        start: bStart.instant,
        end: bEnd.instant,
      });
    }
  }

  return results;
}

function addDaysIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Computes the full astronomical Panchang for a civil date and geographic observer.
 */
export function computeDailyAstronomicalPanchang(
  dateStr: string,
  observer: GeographicObserver
): DailyAstronomicalPanchang {
  const civilDayStartUtc = localCivilMidnightToUtc(dateStr, observer.timezone);
  const nextDateStr = addDaysIso(dateStr, 1);
  const civilDayEndUtc = localCivilMidnightToUtc(nextDateStr, observer.timezone);

  const sunRiseSet = getLocalSunriseSunset(dateStr, observer);
  const anchorInstant =
    sunRiseSet.sunrise ??
    new Date((civilDayStartUtc.getTime() + civilDayEndUtc.getTime()) / 2);

  const [y, m, d] = dateStr.split("-").map(Number);
  const weekdayIdx = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  const vara = VARA_NAMES[weekdayIdx]!;

  const tithiAtSunrise = getAstronomicalTithiAt(anchorInstant);
  const nakshatraAtSunrise = getSiderealNakshatraAt(anchorInstant);
  const yogaAtSunrise = getAstronomicalYogaAt(anchorInstant);
  const karanaAtSunrise = getAstronomicalKaranaAt(anchorInstant);

  const tithisInCivilDay = findSegmentsInWindow<AstronomicalTithi>({
    angleDegFn: getMoonSunElongationDeg,
    totalSegments: 30,
    windowStart: civilDayStartUtc,
    windowEnd: civilDayEndUtc,
    buildValue: (_seg, mid) => getAstronomicalTithiAt(mid),
  });

  const nakshatrasInCivilDay = findSegmentsInWindow<{
    index1to27: number;
    name: (typeof NAKSHATRA_NAMES)[number];
  }>({
    angleDegFn: getSiderealMoonLongitude,
    totalSegments: 27,
    windowStart: civilDayStartUtc,
    windowEnd: civilDayEndUtc,
    buildValue: (seg) => ({
      index1to27: seg + 1,
      name: NAKSHATRA_NAMES[seg]!,
    }),
  });

  const yogasInCivilDay = findSegmentsInWindow<AstronomicalYoga>({
    angleDegFn: getSiderealSunMoonSumDeg,
    totalSegments: 27,
    windowStart: civilDayStartUtc,
    windowEnd: civilDayEndUtc,
    buildValue: (_seg, mid) => getAstronomicalYogaAt(mid),
  });

  const karanasInCivilDay = findSegmentsInWindow<AstronomicalKarana>({
    angleDegFn: getMoonSunElongationDeg,
    totalSegments: 60,
    windowStart: civilDayStartUtc,
    windowEnd: civilDayEndUtc,
    buildValue: (_seg, mid) => getAstronomicalKaranaAt(mid),
  });

  return {
    date: dateStr,
    timezone: observer.timezone,
    observer,
    civilDayStartUtc,
    civilDayEndUtc,
    sunrise: sunRiseSet.sunrise,
    sunset: sunRiseSet.sunset,
    sunriseConvention: sunRiseSet.convention,
    vara,
    tithiAtSunrise,
    tithisInCivilDay,
    nakshatraAtSunrise,
    nakshatrasInCivilDay,
    yogaAtSunrise,
    yogasInCivilDay,
    karanaAtSunrise,
    karanasInCivilDay,
  };
}
