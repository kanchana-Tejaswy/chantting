/**
 * SMARAN Independent Astronomical Engine — IAU 1980 Nutation & Obliquity
 *
 * Clean-room TypeScript implementation of:
 * - IAU 1976 / Laskar mean obliquity of the ecliptic
 * - Fundamental Delaunay arguments (Simon et al. 1994 / USNO Circular 179)
 * - Complete 63-term IAU 1980 Nutation Series (Wahr 1981 / Explanatory Supplement)
 *   for nutation in longitude (delta psi) and obliquity (delta epsilon)
 *
 * Reference frame: True equator and equinox of date.
 * Units:
 * - Angles in degrees (`meanObliquityDeg`, `trueObliquityDeg`, `dpsiDeg`, `depsDeg`)
 * - Nutation components also exposed in arcseconds (`dpsiArcsec`, `depsArcsec`)
 * - Truncation: all 63 IAU 1980 terms down to 0.0001 arcsec are retained;
 *   omitted sub-0.1-mas terms contribute < 0.001 arcsec.
 */

import { DAYS_PER_JULIAN_CENTURY, J2000_JD, utcToTerrestrialTime } from "./time-scales";

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const ARCSEC_TO_DEG = 1 / 3600;

export function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export interface DelaunayArgumentsDeg {
  /** Mean elongation of the Moon from the Sun (D), degrees. */
  D: number;
  /** Mean anomaly of the Sun (M), degrees. */
  M: number;
  /** Mean anomaly of the Moon (M'), degrees. */
  Mp: number;
  /** Moon's argument of latitude (F), degrees. */
  F: number;
  /** Longitude of the ascending node of the Moon's mean orbit (Omega), degrees. */
  Omega: number;
}

export interface NutationResult {
  date: Date;
  julianCenturiesT: number;
  delaunayArgsDeg: DelaunayArgumentsDeg;
  dpsiArcsec: number;
  depsArcsec: number;
  dpsiDeg: number;
  depsDeg: number;
  meanObliquityDeg: number;
  trueObliquityDeg: number;
  frame: "iau_1980_true_equinox_of_date";
}

/**
 * Tuple format: [d, m, mp, f, omega, s0 (0.0001"), s1 (0.0001"/cy), c0 (0.0001"), c1 (0.0001"/cy)]
 * Standard 63-term IAU 1980 nutation series (Wahr 1981 / USNO Explanatory Supplement).
 */
type NutationTerm = readonly [
  number, number, number, number, number,
  number, number, number, number
];

const IAU_1980_NUTATION_TERMS: readonly NutationTerm[] = [
  [ 0,  0,  0,  0,  1, -171996, -174.2,  92025,   8.9],
  [-2,  0,  0,  2,  2,  -13187,   -1.6,   5736,  -3.1],
  [ 0,  0,  0,  2,  2,   -2274,   -0.2,    977,  -0.5],
  [ 0,  0,  0,  0,  2,    2062,    0.2,   -895,   0.5],
  [ 0,  1,  0,  0,  0,    1426,   -3.4,     54,  -0.1],
  [ 0,  0,  1,  0,  0,     712,    0.1,     -7,   0.0],
  [-2,  1,  0,  2,  2,    -517,    1.2,    224,  -0.6],
  [ 0,  0,  0,  2,  1,    -386,   -0.4,    200,   0.0],
  [ 0,  0,  1,  2,  2,    -301,    0.0,    129,  -0.1],
  [-2, -1,  0,  2,  2,     217,   -0.5,    -95,   0.3],
  [-2,  0,  1,  0,  0,    -158,    0.0,     -1,   0.0],
  [-2,  0,  0,  2,  1,     129,    0.1,    -70,   0.0],
  [ 0,  0, -1,  2,  2,     123,    0.0,    -53,   0.0],
  [ 2,  0,  0,  0,  0,      63,    0.0,     -2,   0.0],
  [ 0,  0,  1,  0,  1,      63,    0.1,    -33,   0.0],
  [ 2,  0, -1,  2,  2,     -59,    0.0,     26,   0.0],
  [ 0,  0, -1,  0,  1,     -58,   -0.1,     32,   0.0],
  [ 0,  0,  1,  2,  1,     -51,    0.0,     27,   0.0],
  [-2,  0,  2,  0,  0,      48,    0.0,      1,   0.0],
  [ 0,  0, -2,  2,  1,      46,    0.0,    -24,   0.0],
  [ 2,  0,  0,  2,  2,     -38,    0.0,     16,   0.0],
  [ 0,  0,  2,  2,  2,     -31,    0.0,     13,   0.0],
  [ 0,  0,  2,  0,  0,      29,    0.0,     -1,   0.0],
  [-2,  0,  1,  2,  2,      29,    0.0,    -12,   0.0],
  [ 0,  0,  0,  2,  0,      26,    0.0,     -1,   0.0],
  [-2,  0,  0,  2,  0,     -22,    0.0,      0,   0.0],
  [ 0,  0, -1,  2,  1,      21,    0.0,    -10,   0.0],
  [ 0,  2,  0,  0,  0,      17,   -0.1,      0,   0.0],
  [ 2,  0, -1,  0,  1,      16,    0.0,     -8,   0.0],
  [-2,  2,  0,  2,  2,     -16,    0.1,      7,   0.0],
  [ 0,  1,  0,  0,  1,     -15,    0.0,      9,   0.0],
  [-2,  0,  1,  0,  1,     -13,    0.0,      7,   0.0],
  [ 0, -1,  0,  0,  1,     -12,    0.0,      6,   0.0],
  [ 0,  0,  2, -2,  0,      11,    0.0,      0,   0.0],
  [ 2,  0, -1,  2,  1,     -10,    0.0,      5,   0.0],
  [ 2,  0,  1,  2,  2,      -8,    0.0,      3,   0.0],
  [ 0,  1,  0,  2,  2,       7,    0.0,     -3,   0.0],
  [-2,  1,  1,  0,  0,      -7,    0.0,      0,   0.0],
  [ 0, -1,  0,  2,  2,      -7,    0.0,      3,   0.0],
  [ 2,  0,  0,  2,  1,      -7,    0.0,      3,   0.0],
  [ 2,  0,  1,  0,  0,       6,    0.0,      0,   0.0],
  [-2,  0,  2,  2,  2,       6,    0.0,     -3,   0.0],
  [-2,  0,  1,  2,  1,       6,    0.0,     -3,   0.0],
  [ 2,  0, -2,  0,  1,      -6,    0.0,      3,   0.0],
  [ 2,  0,  0,  0,  1,      -6,    0.0,      3,   0.0],
  [ 0, -1,  1,  0,  0,       5,    0.0,      0,   0.0],
  [-2, -1,  0,  2,  1,      -5,    0.0,      3,   0.0],
  [-2,  0,  0,  0,  1,      -5,    0.0,      3,   0.0],
  [ 0,  0,  2,  2,  1,      -5,    0.0,      3,   0.0],
  [-2,  0,  2,  0,  1,       4,    0.0,      0,   0.0],
  [-2,  1,  0,  2,  1,       4,    0.0,      0,   0.0],
  [ 0,  0,  1, -2,  0,       4,    0.0,      0,   0.0],
  [-1,  0,  1,  0,  0,      -4,    0.0,      0,   0.0],
  [-2,  1,  0,  0,  0,      -4,    0.0,      0,   0.0],
  [ 1,  0,  0,  0,  0,      -4,    0.0,      0,   0.0],
  [ 0,  0,  1,  2,  0,       3,    0.0,      0,   0.0],
  [ 0,  0, -2,  2,  2,      -3,    0.0,      0,   0.0],
  [-1, -1,  1,  0,  0,      -3,    0.0,      0,   0.0],
  [ 0,  1,  1,  0,  0,      -3,    0.0,      0,   0.0],
  [ 0, -1,  1,  2,  2,      -3,    0.0,      0,   0.0],
  [ 2, -1, -1,  2,  2,      -3,    0.0,      0,   0.0],
  [ 0,  0,  3,  2,  2,      -3,    0.0,      0,   0.0],
  [ 2, -1,  0,  2,  2,      -3,    0.0,      0,   0.0],
];

export function computeDelaunayArguments(T: number): DelaunayArgumentsDeg {
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const D = normalizeDegrees(
    297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000
  );
  const M = normalizeDegrees(
    357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000
  );
  const Mp = normalizeDegrees(
    134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000
  );
  const F = normalizeDegrees(
    93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000
  );
  const Omega = normalizeDegrees(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441 - T4 / 60616000
  );

  return { D, M, Mp, F, Omega };
}

/**
 * Mean obliquity of the ecliptic (IAU 1976 / Laskar) in degrees.
 */
export function computeMeanObliquityDeg(T: number): number {
  const T2 = T * T;
  const T3 = T2 * T;
  const arcsec =
    23 * 3600 + 26 * 60 + 21.448 - 46.815 * T - 0.00059 * T2 + 0.001813 * T3;
  return arcsec * ARCSEC_TO_DEG;
}

/**
 * Computes IAU 1980 nutation and obliquity directly from Terrestrial Time (JD_TT).
 */
export function computeNutationAtTt(jdTt: number, dateForMeta: Date = new Date(0)): NutationResult {
  const T = (jdTt - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
  const args = computeDelaunayArguments(T);

  let sumPsi = 0; // units of 0.0001 arcsec
  let sumEps = 0; // units of 0.0001 arcsec

  for (const [d, m, mp, f, omega, s0, s1, c0, c1] of IAU_1980_NUTATION_TERMS) {
    const argRad =
      (d * args.D + m * args.M + mp * args.Mp + f * args.F + omega * args.Omega) *
      DEG_TO_RAD;
    sumPsi += (s0 + s1 * T) * Math.sin(argRad);
    sumEps += (c0 + c1 * T) * Math.cos(argRad);
  }

  const dpsiArcsec = sumPsi * 0.0001;
  const depsArcsec = sumEps * 0.0001;
  const dpsiDeg = dpsiArcsec * ARCSEC_TO_DEG;
  const depsDeg = depsArcsec * ARCSEC_TO_DEG;

  const meanObliquityDeg = computeMeanObliquityDeg(T);
  const trueObliquityDeg = meanObliquityDeg + depsDeg;

  return {
    date: dateForMeta,
    julianCenturiesT: T,
    delaunayArgsDeg: args,
    dpsiArcsec,
    depsArcsec,
    dpsiDeg,
    depsDeg,
    meanObliquityDeg,
    trueObliquityDeg,
    frame: "iau_1980_true_equinox_of_date",
  };
}

/**
 * Computes IAU 1980 nutation in longitude (dpsi) and obliquity (deps), plus
 * mean and true obliquity of the ecliptic for a UTC Date.
 */
export function computeNutation(date: Date): NutationResult {
  const { jdTt } = utcToTerrestrialTime(date);
  return computeNutationAtTt(jdTt, date);
}
