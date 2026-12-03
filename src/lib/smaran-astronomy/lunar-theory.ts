/**
 * SMARAN Independent Astronomical Engine — Lunar Theory (Truncated ELP-2000/82)
 *
 * Clean-room TypeScript implementation of geocentric lunar ecliptic longitude,
 * latitude, and Earth-Moon distance based on the ELP-2000/82 periodic series
 * (Chapront-Touze & Chapront, 1983, Astronomy & Astrophysics 124, 50-62),
 * transformed to the apparent true equinox of date frame via IAU 1980 nutation.
 *
 * Supported date range: 1900-01-01 to 2100-12-31.
 * Reference frame: `apparent_ecliptic_true_equinox_of_date`
 * Compatible with `solar-theory.ts` for Moon-Sun elongation and Tithi computations.
 */

import {
  ARCSEC_TO_DEG,
  computeNutationAtTt,
  DEG_TO_RAD,
  normalizeDegrees,
} from "./nutation";
import { DAYS_PER_JULIAN_CENTURY, J2000_JD, utcToTerrestrialTime } from "./time-scales";

// [d, m, mp, f, lonCoeff (0.000001 deg), distCoeff (0.001 km)]
type LunarLonDistTerm = readonly [number, number, number, number, number, number];

// [d, m, mp, f, latCoeff (0.000001 deg)]
type LunarLatTerm = readonly [number, number, number, number, number];

// Primary 60 ELP-2000/82 periodic terms for lunar longitude & distance
const LUNAR_LON_DIST_TERMS: readonly LunarLonDistTerm[] = [
  [ 0,  0,  1,  0,  6288774, -20905355],
  [ 2,  0, -1,  0,  1274027,  -3699111],
  [ 2,  0,  0,  0,   658314,  -2955968],
  [ 0,  0,  2,  0,   213618,   -569925],
  [ 0,  1,  0,  0,  -185116,     48888],
  [ 0,  0,  0,  2,  -114332,     -3149],
  [ 2,  0, -2,  0,    58793,    246158],
  [ 2, -1, -1,  0,    57066,   -152138],
  [ 2,  0,  1,  0,    53322,   -170733],
  [ 2, -1,  0,  0,    45758,   -204586],
  [ 0,  1, -1,  0,   -40923,   -129620],
  [ 1,  0,  0,  0,   -34720,    108743],
  [ 0,  1,  1,  0,   -30383,    104755],
  [ 2,  0,  0, -2,    15327,     10321],
  [ 0,  0,  1,  2,   -12528,         0],
  [ 0,  0,  1, -2,    10980,     79661],
  [ 4,  0, -1,  0,    10675,    -34782],
  [ 0,  0,  3,  0,    10034,    -23210],
  [ 4,  0, -2,  0,     8548,    -21636],
  [ 2,  1, -1,  0,    -7888,     24208],
  [ 2,  1,  0,  0,    -6766,     30824],
  [ 1,  0, -1,  0,    -5163,     -8379],
  [ 1,  1,  0,  0,     4987,    -16675],
  [ 2, -1,  1,  0,     4036,    -12831],
  [ 2,  0,  2,  0,     3994,    -10445],
  [ 4,  0,  0,  0,     3861,    -11650],
  [ 2,  0, -3,  0,     3665,     14403],
  [ 0,  1, -2,  0,    -2689,     -7003],
  [ 2,  0, -1,  2,    -2602,         0],
  [ 2, -1, -2,  0,     2390,     10056],
  [ 1,  0,  1,  0,    -2348,      6322],
  [ 2, -2,  0,  0,     2236,     -9884],
  [ 0,  1,  2,  0,    -2120,      5751],
  [ 0,  2,  0,  0,    -2069,         0],
  [ 2, -2, -1,  0,     2048,     -4950],
  [ 2,  0,  1, -2,    -1773,      4130],
  [ 2,  0,  0,  2,    -1595,         0],
  [ 4, -1, -1,  0,     1215,     -3958],
  [ 0,  0,  2,  2,    -1110,         0],
  [ 3,  0, -1,  0,     -892,      3258],
  [ 2,  1,  1,  0,     -810,      2616],
  [ 4, -1, -2,  0,      759,     -1897],
  [ 0,  2, -1,  0,     -713,     -2117],
  [ 2,  2, -1,  0,     -700,      2354],
  [ 2,  1, -2,  0,      691,         0],
  [ 2, -1,  0, -2,      596,         0],
  [ 4,  0,  1,  0,      549,     -1423],
  [ 0,  0,  4,  0,      537,     -1117],
  [ 4, -1,  0,  0,      520,     -1571],
  [ 1,  0, -2,  0,     -487,     -1739],
  [ 2,  1,  0, -2,     -399,         0],
  [ 0,  0,  2, -2,     -381,     -4421],
  [ 1,  1,  1,  0,      351,         0],
  [ 3,  0, -2,  0,     -340,         0],
  [ 4,  0, -3,  0,      330,         0],
  [ 2, -1,  2,  0,      327,         0],
  [ 0,  2,  1,  0,     -323,      1165],
  [ 1,  1, -1,  0,      299,         0],
  [ 2,  0,  3,  0,      294,         0],
  [ 2,  0, -1, -2,        0,      8752],
];

// Primary 60 ELP-2000/82 periodic terms for lunar ecliptic latitude
const LUNAR_LAT_TERMS: readonly LunarLatTerm[] = [
  [ 0,  0,  0,  1,  5128122],
  [ 0,  0,  1,  1,   280602],
  [ 0,  0,  1, -1,   277693],
  [ 2,  0,  0, -1,   173237],
  [ 2,  0, -1,  1,    55413],
  [ 2,  0, -1, -1,    46271],
  [ 2,  0,  0,  1,    32573],
  [ 0,  0,  2,  1,    17198],
  [ 2,  0,  1, -1,     9266],
  [ 0,  0,  2, -1,     8822],
  [ 2, -1,  0, -1,     8216],
  [ 2,  0, -2, -1,     4324],
  [ 2,  0,  1,  1,     4200],
  [ 2,  1,  0, -1,    -3359],
  [ 2, -1, -1,  1,     2463],
  [ 2, -1,  0,  1,     2211],
  [ 2, -1, -1, -1,     2065],
  [ 0,  1, -1, -1,    -1870],
  [ 4,  0, -1, -1,     1828],
  [ 0,  1,  0,  1,    -1794],
  [ 0,  0,  0,  3,    -1749],
  [ 0,  1, -1,  1,    -1565],
  [ 1,  0,  0,  1,    -1491],
  [ 0,  1,  1,  1,    -1475],
  [ 0,  1,  1, -1,    -1410],
  [ 0,  1,  0, -1,    -1344],
  [ 1,  0,  0, -1,    -1335],
  [ 0,  0,  3,  1,     1107],
  [ 4,  0,  0, -1,     1021],
  [ 4,  0, -1,  1,      833],
  [ 0,  0,  1, -3,      777],
  [ 4,  0, -2,  1,      671],
  [ 2,  0,  0, -3,      607],
  [ 2,  0,  2, -1,      596],
  [ 2, -1,  1, -1,      491],
  [ 2,  0, -2,  1,     -451],
  [ 0,  0,  3, -1,      439],
  [ 2,  0,  2,  1,      422],
  [ 2,  0, -3, -1,      421],
  [ 2,  1, -1,  1,     -366],
  [ 2,  1,  0,  1,     -351],
  [ 4,  0,  0,  1,      331],
  [ 2, -1,  1,  1,      315],
  [ 2, -2,  0, -1,      302],
  [ 0,  0,  1,  3,     -283],
  [ 2,  1,  1, -1,     -229],
  [ 1,  1,  0, -1,      223],
  [ 1,  1,  0,  1,      223],
  [ 0,  1, -2, -1,     -220],
  [ 2,  1, -1, -1,     -220],
  [ 1,  0,  1,  1,     -185],
  [ 2, -1, -2, -1,      181],
  [ 0,  1,  2,  1,     -177],
  [ 4,  0, -2, -1,      176],
  [ 4, -1, -1, -1,      166],
  [ 1,  0,  1, -1,     -164],
  [ 4,  0,  1, -1,      132],
  [ 1,  0, -1, -1,     -119],
  [ 4, -1,  0, -1,      115],
  [ 2, -2,  0,  1,      107],
];

export interface LunarPosition {
  date: Date;
  /** Apparent geocentric lunar ecliptic longitude in degrees [0, 360). */
  apparentLongitudeDeg: number;
  /** Apparent geocentric lunar ecliptic latitude in degrees. */
  apparentLatitudeDeg: number;
  /** Geocentric Earth-Moon distance in kilometers. */
  distanceKm: number;
  /** Mean-equinox-of-date geocentric lunar longitude in degrees. */
  meanEquinoxLongitudeDeg: number;
  frame: "apparent_ecliptic_true_equinox_of_date";
  corrections: readonly ["solar_eccentricity", "planetary_venus_jupiter", "earth_flattening", "nutation_dpsi"];
  supportedRange: "1900-01-01..2100-12-31";
}

/**
 * Computes apparent geocentric lunar ecliptic coordinates directly at Terrestrial Time (JD_TT).
 */
export function computeLunarPositionAtTt(jdTt: number, dateForMeta: Date = new Date(0)): LunarPosition {
  const T = (jdTt - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  // Moon's mean longitude L' (deg)
  const Lp = normalizeDegrees(
    218.3164477 +
      481267.88123421 * T -
      0.0015786 * T2 +
      T3 / 538841 -
      T4 / 65194000
  );

  // Delaunay fundamental arguments (deg)
  const D = normalizeDegrees(
    297.8501921 +
      445267.1114034 * T -
      0.0018819 * T2 +
      T3 / 545868 -
      T4 / 113065000
  );
  const M = normalizeDegrees(
    357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000
  );
  const Mp = normalizeDegrees(
    134.9633964 +
      477198.8675055 * T +
      0.0087414 * T2 +
      T3 / 69699 -
      T4 / 14712000
  );
  const F = normalizeDegrees(
    93.272095 +
      483202.0175233 * T -
      0.0036539 * T2 -
      T3 / 3526000 +
      T4 / 863310000
  );

  // Planetary & Earth-flattening additive arguments (deg)
  const A1 = normalizeDegrees(119.75 + 131.849 * T);
  const A2 = normalizeDegrees(53.09 + 479264.29 * T);
  const A3 = normalizeDegrees(313.45 + 481266.484 * T);

  // Solar eccentricity factor
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const E2 = E * E;

  let sumLon = 0; // 10^-6 deg
  let sumDist = 0; // 10^-3 km

  for (const [d, m, mp, f, lonCoeff, distCoeff] of LUNAR_LON_DIST_TERMS) {
    const argRad = (d * D + m * M + mp * Mp + f * F) * DEG_TO_RAD;
    const absM = Math.abs(m);
    const eFactor = absM === 1 ? E : absM === 2 ? E2 : 1;

    if (lonCoeff !== 0) {
      sumLon += lonCoeff * eFactor * Math.sin(argRad);
    }
    if (distCoeff !== 0) {
      sumDist += distCoeff * eFactor * Math.cos(argRad);
    }
  }

  // Planetary (Venus, Jupiter) & Earth flattening corrections to longitude (10^-6 deg)
  sumLon +=
    3958 * Math.sin(A1 * DEG_TO_RAD) +
    1962 * Math.sin((Lp - F) * DEG_TO_RAD) +
    318 * Math.sin(A2 * DEG_TO_RAD);

  let sumLat = 0; // 10^-6 deg
  for (const [d, m, mp, f, latCoeff] of LUNAR_LAT_TERMS) {
    const argRad = (d * D + m * M + mp * Mp + f * F) * DEG_TO_RAD;
    const absM = Math.abs(m);
    const eFactor = absM === 1 ? E : absM === 2 ? E2 : 1;
    sumLat += latCoeff * eFactor * Math.sin(argRad);
  }

  // Earth flattening & planetary corrections to latitude (10^-6 deg)
  sumLat +=
    -2235 * Math.sin(Lp * DEG_TO_RAD) +
    382 * Math.sin(A3 * DEG_TO_RAD) +
    175 * Math.sin((A1 - F) * DEG_TO_RAD) +
    175 * Math.sin((A1 + F) * DEG_TO_RAD) +
    127 * Math.sin((Lp - Mp) * DEG_TO_RAD) -
    115 * Math.sin((Lp + Mp) * DEG_TO_RAD);

  const meanEquinoxLongitudeDeg = normalizeDegrees(Lp + sumLon * 1e-6);
  const apparentLatitudeDeg = sumLat * 1e-6;
  const distanceKm = 385000.56 + sumDist * 1e-3;

  // Transform mean equinox of date -> true equinox of date via IAU 1980 nutation
  const nutation = computeNutationAtTt(jdTt, dateForMeta);
  const apparentLongitudeDeg = normalizeDegrees(
    meanEquinoxLongitudeDeg + nutation.dpsiDeg
  );

  // Note: lunar aberration is ~0.7" (ignored here; documented in accuracy report)
  void ARCSEC_TO_DEG;

  return {
    date: dateForMeta,
    apparentLongitudeDeg,
    apparentLatitudeDeg,
    distanceKm,
    meanEquinoxLongitudeDeg,
    frame: "apparent_ecliptic_true_equinox_of_date",
    corrections: [
      "solar_eccentricity",
      "planetary_venus_jupiter",
      "earth_flattening",
      "nutation_dpsi",
    ],
    supportedRange: "1900-01-01..2100-12-31",
  };
}

/**
 * Computes apparent geocentric lunar ecliptic coordinates referred to the
 * true equinox of date using truncated ELP-2000/82 + IAU 1980 nutation.
 */
export function computeLunarPosition(date: Date): LunarPosition {
  const { jdTt } = utcToTerrestrialTime(date);
  return computeLunarPositionAtTt(jdTt, date);
}
