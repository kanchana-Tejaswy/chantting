/**
 * SMARAN Independent Astronomical Engine — Panchang Elements
 *
 * Pure TypeScript, zero external dependencies. Uses SMARAN's own `solar-theory.ts`,
 * `lunar-theory.ts`, `lahiri-ayanamsa.ts`, and `time-scales.ts` to compute:
 *   1. Tithi (1..30) with all 30 traditional names & Shukla/Krishna Paksha
 *   2. Nakshatra (1..27) with all 27 names & Pada (1..4)
 *   3. Yoga (1..27) with all 27 traditional names
 *   4. Karana (1..60) with all 11 traditional names (7 repeating + 4 fixed)
 *   5. Exact transition instants via monotonic bisection root-finding
 *   6. Lunar phase searches (New Moon / Full Moon) & Solar Sankranti instants
 *
 * Frame Convention:
 * - Tithi & Karana use Moon-Sun elongation in `apparent_ecliptic_true_equinox_of_date`.
 * - Nakshatra & Yoga use Nirayana sidereal longitudes (`tropical - True Lahiri Ayanamsa`).
 * - Purely astronomical: contains NO Ekadashi, Parana, or festival observance rules.
 */

import { computeLahiriAyanamsaAtTt } from "./lahiri-ayanamsa";
import { computeLunarPositionAtTt } from "./lunar-theory";
import { normalizeDegrees } from "./nutation";
import { computeSolarPositionAtTt } from "./solar-theory";
import {
  julianDayUtcToDate,
  SECONDS_PER_DAY,
  utcToTerrestrialTime,
} from "./time-scales";

export type Paksha = "shukla" | "krishna";

export const TITHI_NAMES_15 = [
  { number: 1, name: "Pratipat", devanagari: "प्रतिपदा" },
  { number: 2, name: "Dvitiya", devanagari: "द्वितीया" },
  { number: 3, name: "Tritiya", devanagari: "तृतीया" },
  { number: 4, name: "Chaturthi", devanagari: "चतुर्थी" },
  { number: 5, name: "Panchami", devanagari: "पंचमी" },
  { number: 6, name: "Shashti", devanagari: "षष्ठी" },
  { number: 7, name: "Saptami", devanagari: "सप्तमी" },
  { number: 8, name: "Ashtami", devanagari: "अष्टमी" },
  { number: 9, name: "Navami", devanagari: "नवमी" },
  { number: 10, name: "Dashami", devanagari: "दशमी" },
  { number: 11, name: "Ekadashi", devanagari: "एकादशी" },
  { number: 12, name: "Dvadashi", devanagari: "द्वादशी" },
  { number: 13, name: "Trayodashi", devanagari: "त्रयोदशी" },
  { number: 14, name: "Chaturdashi", devanagari: "चतुर्दशी" },
  { number: 15, name: "Purnima / Amavasya", devanagari: "पूर्णिमा / अमावस्या" },
] as const;

export const ALL_30_TITHI_NAMES = [
  "Shukla Pratipat",
  "Shukla Dvitiya",
  "Shukla Tritiya",
  "Shukla Chaturthi",
  "Shukla Panchami",
  "Shukla Shashti",
  "Shukla Saptami",
  "Shukla Ashtami",
  "Shukla Navami",
  "Shukla Dashami",
  "Shukla Ekadashi",
  "Shukla Dvadashi",
  "Shukla Trayodashi",
  "Shukla Chaturdashi",
  "Purnima",
  "Krishna Pratipat",
  "Krishna Dvitiya",
  "Krishna Tritiya",
  "Krishna Chaturthi",
  "Krishna Panchami",
  "Krishna Shashti",
  "Krishna Saptami",
  "Krishna Ashtami",
  "Krishna Navami",
  "Krishna Dashami",
  "Krishna Ekadashi",
  "Krishna Dvadashi",
  "Krishna Trayodashi",
  "Krishna Chaturdashi",
  "Amavasya",
] as const;

export const NAKSHATRA_NAMES_27 = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
] as const;

export const YOGA_NAMES_27 = [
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

export const REPEATING_KARANA_NAMES_7 = [
  "Bava",
  "Balava",
  "Kaulava",
  "Taitila",
  "Garaja",
  "Vanija",
  "Vishti",
] as const;

export const FIXED_KARANA_NAMES_4 = [
  "Kimstughna",
  "Shakuni",
  "Chatushpada",
  "Naga",
] as const;

export type KaranaName =
  | (typeof REPEATING_KARANA_NAMES_7)[number]
  | (typeof FIXED_KARANA_NAMES_4)[number];

export interface TithiElement {
  index1to30: number;
  tithiNumber: number; // 1..15
  paksha: Paksha;
  name: string;
  fullName: (typeof ALL_30_TITHI_NAMES)[number];
  devanagari: string;
  elongationDeg: number;
  progressFraction: number;
}

export interface NakshatraElement {
  index1to27: number;
  name: (typeof NAKSHATRA_NAMES_27)[number];
  pada: 1 | 2 | 3 | 4;
  siderealMoonLonDeg: number;
  progressFraction: number;
}

export interface YogaElement {
  index1to27: number;
  name: (typeof YOGA_NAMES_27)[number];
  siderealSumDeg: number;
  progressFraction: number;
}

export interface KaranaElement {
  index1to60: number;
  name: KaranaName;
  isFixed: boolean;
  elongationDeg: number;
  progressFraction: number;
}

export interface ElementTransition<T> {
  value: T;
  startUtc: Date;
  endUtc: Date;
}

export function signedAngleDiffDeg(aDeg: number, bDeg: number): number {
  let diff = normalizeDegrees(aDeg) - normalizeDegrees(bDeg);
  if (diff >= 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

export function getElongationAt(date: Date): number {
  const { jdTt } = utcToTerrestrialTime(date);
  const sun = computeSolarPositionAtTt(jdTt, date);
  const moon = computeLunarPositionAtTt(jdTt, date);
  return normalizeDegrees(moon.apparentLongitudeDeg - sun.apparentLongitudeDeg);
}

export function getSiderealSunLonAt(date: Date): number {
  const { jdTt } = utcToTerrestrialTime(date);
  const sun = computeSolarPositionAtTt(jdTt, date);
  const ay = computeLahiriAyanamsaAtTt(jdTt, date);
  return normalizeDegrees(sun.apparentLongitudeDeg - ay.trueAyanamsaDeg);
}

export function getSiderealMoonLonAt(date: Date): number {
  const { jdTt } = utcToTerrestrialTime(date);
  const moon = computeLunarPositionAtTt(jdTt, date);
  const ay = computeLahiriAyanamsaAtTt(jdTt, date);
  return normalizeDegrees(moon.apparentLongitudeDeg - ay.trueAyanamsaDeg);
}

export function getSiderealSumAt(date: Date): number {
  const { jdTt } = utcToTerrestrialTime(date);
  const sun = computeSolarPositionAtTt(jdTt, date);
  const moon = computeLunarPositionAtTt(jdTt, date);
  const ay = computeLahiriAyanamsaAtTt(jdTt, date);
  const sunSid = normalizeDegrees(sun.apparentLongitudeDeg - ay.trueAyanamsaDeg);
  const moonSid = normalizeDegrees(moon.apparentLongitudeDeg - ay.trueAyanamsaDeg);
  return normalizeDegrees(sunSid + moonSid);
}

export function getTithiAt(date: Date): TithiElement {
  const elongationDeg = getElongationAt(date);
  const zeroBased = Math.floor(elongationDeg / 12) % 30;
  const index1to30 = zeroBased + 1;
  const paksha: Paksha = zeroBased < 15 ? "shukla" : "krishna";
  const tithiIdx15 = zeroBased % 15;
  const meta15 = TITHI_NAMES_15[tithiIdx15]!;
  const fullName = ALL_30_TITHI_NAMES[zeroBased]!;
  const name =
    index1to30 === 15
      ? "Purnima"
      : index1to30 === 30
        ? "Amavasya"
        : meta15.name;

  return {
    index1to30,
    tithiNumber: meta15.number,
    paksha,
    name,
    fullName,
    devanagari: meta15.devanagari,
    elongationDeg,
    progressFraction: (elongationDeg - zeroBased * 12) / 12,
  };
}

const SPAN_27 = 360 / 27;

export function getNakshatraAt(date: Date): NakshatraElement {
  const siderealMoonLonDeg = getSiderealMoonLonAt(date);
  const zeroBased = Math.floor(siderealMoonLonDeg / SPAN_27) % 27;
  const offset = siderealMoonLonDeg - zeroBased * SPAN_27;
  const pada = (Math.floor(offset / (SPAN_27 / 4)) + 1) as 1 | 2 | 3 | 4;
  return {
    index1to27: zeroBased + 1,
    name: NAKSHATRA_NAMES_27[zeroBased]!,
    pada,
    siderealMoonLonDeg,
    progressFraction: offset / SPAN_27,
  };
}

export function getYogaAt(date: Date): YogaElement {
  const siderealSumDeg = getSiderealSumAt(date);
  const zeroBased = Math.floor(siderealSumDeg / SPAN_27) % 27;
  const offset = siderealSumDeg - zeroBased * SPAN_27;
  return {
    index1to27: zeroBased + 1,
    name: YOGA_NAMES_27[zeroBased]!,
    siderealSumDeg,
    progressFraction: offset / SPAN_27,
  };
}

export function getKaranaAt(date: Date): KaranaElement {
  const elongationDeg = getElongationAt(date);
  const zeroBased = Math.floor(elongationDeg / 6) % 60;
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
    name = REPEATING_KARANA_NAMES_7[(index1to60 - 2) % 7]!;
  }

  return {
    index1to60,
    name,
    isFixed,
    elongationDeg,
    progressFraction: (elongationDeg - zeroBased * 6) / 6,
  };
}

/**
 * Bisection root-finder for a monotonic angular quantity crossing `targetDeg` in [loMs, hiMs].
 */
export function bisectAngleCrossing(
  angleDegFn: (date: Date) => number,
  targetDeg: number,
  loMs: number,
  hiMs: number,
  iterations = 45
): Date {
  let lo = loMs;
  let hi = hiMs;
  let fLo = signedAngleDiffDeg(angleDegFn(new Date(lo)), targetDeg);

  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    const fMid = signedAngleDiffDeg(angleDegFn(new Date(mid)), targetDeg);
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return new Date(Math.round((lo + hi) / 2));
}

/**
 * Finds all transitions of an equal-span Panchang division (`totalSegments`)
 * that overlap [windowStartUtc, windowEndUtc).
 */
export function findElementTransitionsInWindow<T>(params: {
  angleDegFn: (date: Date) => number;
  totalSegments: number;
  windowStartUtc: Date;
  windowEndUtc: Date;
  buildValue: (midInstant: Date) => T;
}): ElementTransition<T>[] {
  const { angleDegFn, totalSegments, windowStartUtc, windowEndUtc, buildValue } = params;
  const spanDeg = 360 / totalSegments;
  const startMs = windowStartUtc.getTime();
  const endMs = windowEndUtc.getTime();
  const stepMs = 30 * 60 * 1000;
  const scanStart = startMs - 40 * 3600 * 1000;
  const scanEnd = endMs + 40 * 3600 * 1000;

  const crossings: Date[] = [];
  let prevT = scanStart;
  let prevAngle = angleDegFn(new Date(prevT));
  let prevSeg = Math.floor(prevAngle / spanDeg) % totalSegments;

  for (let t = scanStart + stepMs; t <= scanEnd; t += stepMs) {
    const curAngle = angleDegFn(new Date(t));
    const curSeg = Math.floor(curAngle / spanDeg) % totalSegments;

    if (curSeg !== prevSeg) {
      const targetDeg = normalizeDegrees(curSeg * spanDeg);
      const d1 = signedAngleDiffDeg(prevAngle, targetDeg);
      const d2 = signedAngleDiffDeg(curAngle, targetDeg);
      if (d1 <= 0 && d2 >= 0) {
        crossings.push(bisectAngleCrossing(angleDegFn, targetDeg, prevT, t));
      }
    }

    prevT = t;
    prevAngle = curAngle;
    prevSeg = curSeg;
  }

  const results: ElementTransition<T>[] = [];
  for (let i = 0; i < crossings.length - 1; i++) {
    const startUtc = crossings[i]!;
    const endUtc = crossings[i + 1]!;
    if (endUtc.getTime() > startMs && startUtc.getTime() < endMs) {
      const midInstant = new Date((startUtc.getTime() + endUtc.getTime()) / 2);
      results.push({
        value: buildValue(midInstant),
        startUtc,
        endUtc,
      });
    }
  }
  return results;
}

/**
 * Searches forward (`limitDays > 0`) or backward (`limitDays < 0`) from `startDate`
 * for the nearest lunar phase angle (0 = New Moon, 180 = Full Moon, etc.).
 */
export function searchLunarPhaseInstant(
  targetPhaseDeg: number,
  startDate: Date,
  limitDays: number
): Date | null {
  const target = normalizeDegrees(targetPhaseDeg);
  const startMs = startDate.getTime();
  const stepMs = (limitDays >= 0 ? 1 : -1) * 6 * 3600 * 1000;
  const steps = Math.ceil((Math.abs(limitDays) * 24) / 6);

  let prevT = startMs;
  let prevDiff = signedAngleDiffDeg(getElongationAt(new Date(prevT)), target);

  for (let i = 1; i <= steps; i++) {
    const curT = startMs + i * stepMs;
    const curDiff = signedAngleDiffDeg(getElongationAt(new Date(curT)), target);

    const lo = Math.min(prevT, curT);
    const hi = Math.max(prevT, curT);
    const dLo = prevT < curT ? prevDiff : curDiff;
    const dHi = prevT < curT ? curDiff : prevDiff;

    if (dLo <= 0 && dHi > 0 && dHi - dLo < 40) {
      return bisectAngleCrossing(getElongationAt, target, lo, hi);
    }

    prevT = curT;
    prevDiff = curDiff;
  }

  void julianDayUtcToDate;
  void SECONDS_PER_DAY;
  return null;
}

/**
 * Finds the exact UTC instant when sidereal solar longitude crosses `targetSiderealDeg`
 * within +/- 48 hours of `approxDate`.
 */
export function findSolarSankrantiInstant(
  targetSiderealDeg: number,
  approxDate: Date
): Date | null {
  const target = normalizeDegrees(targetSiderealDeg);
  const baseMs = approxDate.getTime();
  const stepMs = 4 * 3600 * 1000;

  for (let t = baseMs - 48 * 3600 * 1000; t < baseMs + 48 * 3600 * 1000; t += stepMs) {
    const l1 = getSiderealSunLonAt(new Date(t));
    const l2 = getSiderealSunLonAt(new Date(t + stepMs));
    const d1 = signedAngleDiffDeg(l1, target);
    const d2 = signedAngleDiffDeg(l2, target);
    if (d1 <= 0 && d2 > 0 && d2 - d1 > 0 && d2 - d1 < 10) {
      return bisectAngleCrossing(getSiderealSunLonAt, target, t, t + stepMs);
    }
  }
  return null;
}
