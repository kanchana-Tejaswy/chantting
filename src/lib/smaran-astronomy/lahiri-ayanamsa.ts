/**
 * SMARAN Independent Astronomical Engine — Time-Dependent Lahiri Ayanamsa
 *
 * Clean-room TypeScript implementation of the Chitra Paksha (Lahiri) Ayanamsa
 * following the Indian Astronomical Ephemeris (IAE) / Calendar Reform Committee (1955)
 * convention and IAU 1976 general precession in longitude, paired with SMARAN's
 * IAU 1980 nutation module.
 *
 * Convention & Reference Epoch:
 * - Apparent (true-equinox) Chitra Paksha Ayanamsa at J2000.0 (2000-01-01T12:00:00 TT):
 *   23 deg 51 min 25.5324 sec = 85885.5324 arcseconds.
 * - Mean baseline at J2000.0: 85885.5324" - dpsi(J2000.0) (~23 deg 51 min 39.57 sec),
 *   so that adding nutation in longitude dpsi(t) yields the true Ayanamsa at any epoch
 *   without double-counting J2000.0 nutation.
 * - Precession rate: IAU 1976 general precession in longitude:
 *   5029.0966" * T + 1.11161" * T^2 - 0.000113" * T^3.
 *
 * Frame Consistency:
 * - Subtract `trueAyanamsaDeg` from `apparent_ecliptic_true_equinox_of_date`
 *   tropical longitudes (`solar-theory.ts`, `lunar-theory.ts`).
 * - Subtract `meanAyanamsaDeg` ONLY from mean-equinox-of-date longitudes.
 *
 * Supported Range: 1900-01-01 to 2100-12-31.
 */

import {
  ARCSEC_TO_DEG,
  computeNutationAtTt,
  normalizeDegrees,
} from "./nutation";
import {
  DAYS_PER_JULIAN_CENTURY,
  J2000_JD,
  SUPPORTED_MAX_YEAR,
  SUPPORTED_MIN_YEAR,
  utcToTerrestrialTime,
} from "./time-scales";

/** Apparent Chitra Paksha (Lahiri) Ayanamsa at J2000.0 in arcseconds. */
export const LAHIRI_J2000_APPARENT_ARCSEC = 23 * 3600 + 51 * 60 + 25.5324;

/** IAU 1980 nutation in longitude at J2000.0 (2000-01-01T12:00:00 TT). */
const J2000_DPSI_ARCSEC = computeNutationAtTt(
  J2000_JD,
  new Date("2000-01-01T12:00:00Z")
).dpsiArcsec;

/** Mean Chitra Paksha (Lahiri) Ayanamsa at J2000.0 in arcseconds. */
export const LAHIRI_J2000_MEAN_ARCSEC =
  LAHIRI_J2000_APPARENT_ARCSEC - J2000_DPSI_ARCSEC;

export interface LahiriAyanamsaResult {
  date: Date;
  julianCenturiesT: number;
  meanAyanamsaDeg: number;
  nutationLongitudeArcsec: number;
  trueAyanamsaDeg: number;
  convention: "chitra_paksha_iae_1955_iau_1976_1980";
  referenceEpoch: "J2000.0_TT";
  applicableTropicalFrame: "apparent_ecliptic_true_equinox_of_date";
  withinSupportedRange: boolean;
}

/**
 * Computes time-dependent Lahiri Ayanamsa directly at Terrestrial Time (JD_TT).
 */
export function computeLahiriAyanamsaAtTt(
  jdTt: number,
  dateForMeta: Date = new Date(0)
): LahiriAyanamsaResult {
  const T = (jdTt - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
  const T2 = T * T;
  const T3 = T2 * T;

  const meanArcsec =
    LAHIRI_J2000_MEAN_ARCSEC +
    5029.0966 * T +
    1.11161 * T2 -
    0.000113 * T3;

  const nutation = computeNutationAtTt(jdTt, dateForMeta);
  const meanAyanamsaDeg = meanArcsec * ARCSEC_TO_DEG;
  const trueAyanamsaDeg = (meanArcsec + nutation.dpsiArcsec) * ARCSEC_TO_DEG;

  const approxYear = 2000 + T * 100;
  const withinSupportedRange =
    approxYear >= SUPPORTED_MIN_YEAR && approxYear <= SUPPORTED_MAX_YEAR + 1;

  return {
    date: dateForMeta,
    julianCenturiesT: T,
    meanAyanamsaDeg,
    nutationLongitudeArcsec: nutation.dpsiArcsec,
    trueAyanamsaDeg,
    convention: "chitra_paksha_iae_1955_iau_1976_1980",
    referenceEpoch: "J2000.0_TT",
    applicableTropicalFrame: "apparent_ecliptic_true_equinox_of_date",
    withinSupportedRange,
  };
}

/**
 * Computes time-dependent Lahiri Ayanamsa for a UTC Date.
 */
export function computeLahiriAyanamsa(date: Date): LahiriAyanamsaResult {
  const { jdTt } = utcToTerrestrialTime(date);
  return computeLahiriAyanamsaAtTt(jdTt, date);
}

export interface SiderealLongitudeResult {
  date: Date;
  tropicalLongitudeDeg: number;
  ayanamsaDeg: number;
  siderealLongitudeDeg: number;
  siderealFrame: "nirayana_chitra_paksha_lahiri";
}

/**
 * Converts a tropical apparent ecliptic longitude (`apparent_ecliptic_true_equinox_of_date`)
 * into Nirayana sidereal longitude using time-dependent True Lahiri Ayanamsa.
 */
export function tropicalToSiderealLongitude(
  tropicalApparentLongitudeDeg: number,
  frame: "apparent_ecliptic_true_equinox_of_date",
  date: Date
): SiderealLongitudeResult {
  if (frame !== "apparent_ecliptic_true_equinox_of_date") {
    throw new Error(`Incompatible tropical frame "${frame}" for True Lahiri Ayanamsa.`);
  }
  const ayanamsa = computeLahiriAyanamsa(date);
  return {
    date,
    tropicalLongitudeDeg: normalizeDegrees(tropicalApparentLongitudeDeg),
    ayanamsaDeg: ayanamsa.trueAyanamsaDeg,
    siderealLongitudeDeg: normalizeDegrees(
      tropicalApparentLongitudeDeg - ayanamsa.trueAyanamsaDeg
    ),
    siderealFrame: "nirayana_chitra_paksha_lahiri",
  };
}
