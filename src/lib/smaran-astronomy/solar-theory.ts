/**
 * SMARAN Independent Astronomical Engine — Solar Theory (Truncated VSOP87D)
 *
 * Clean-room TypeScript implementation of Earth heliocentric ecliptic longitude (L),
 * latitude (B), and radius vector (R) using the VSOP87D series (Bretagnon & Francou,
 * 1988, Astronomy & Astrophysics 202, 309-315), transformed to apparent geocentric
 * solar coordinates in the true equinox of date frame.
 *
 * Supported date range: 1900-01-01 to 2100-12-31.
 * Reference frame: `apparent_ecliptic_true_equinox_of_date`
 * Corrections applied: FK5 mean equinox offset, IAU 1980 nutation (dpsi),
 * and stellar aberration (-20.4898" / R).
 */

import {
  ARCSEC_TO_DEG,
  computeNutationAtTt,
  DEG_TO_RAD,
  normalizeDegrees,
  RAD_TO_DEG,
} from "./nutation";
import { DAYS_PER_JULIAN_CENTURY, J2000_JD, utcToTerrestrialTime } from "./time-scales";

type VsopTerm = readonly [number, number, number]; // [A, B, C]

// Truncated VSOP87D Earth heliocentric longitude L0..L5 (units of 10^-8 rad)
const VSOP_L0: readonly VsopTerm[] = [
  [175347046, 0, 0],
  [3341656, 4.6692568, 6283.07585],
  [34894, 4.6261, 12566.1517],
  [3497, 2.7441, 5753.3849],
  [3418, 2.8289, 3.5231],
  [3136, 3.6277, 77713.7715],
  [2676, 4.4181, 7860.4194],
  [2343, 6.1352, 3930.2097],
  [1324, 0.7425, 11506.7698],
  [1273, 2.0371, 529.691],
  [1199, 1.1096, 1577.3435],
  [990, 5.233, 5884.927],
  [902, 2.045, 26.298],
  [857, 3.508, 398.149],
  [780, 1.179, 5223.694],
  [753, 2.533, 5507.553],
  [505, 4.583, 18849.228],
  [492, 4.205, 775.523],
  [357, 2.92, 0.067],
  [317, 5.849, 11790.629],
  [284, 1.899, 796.298],
  [271, 0.315, 10977.079],
  [243, 0.345, 5486.778],
  [206, 4.806, 2544.314],
  [205, 1.869, 5573.143],
  [202, 2.458, 6069.777],
  [156, 0.833, 213.299],
  [132, 3.411, 2942.463],
  [126, 1.083, 20.775],
  [115, 0.645, 0.98],
  [103, 0.636, 4694.003],
  [102, 0.976, 15720.839],
  [102, 4.267, 7.114],
  [99, 6.21, 2146.17],
  [98, 0.68, 155.42],
  [86, 5.98, 161000.69],
  [85, 1.3, 6275.96],
  [85, 3.67, 71430.7],
  [80, 1.81, 17260.15],
  [79, 3.04, 12036.46],
  [75, 1.76, 5088.63],
  [74, 3.5, 3154.69],
  [74, 4.68, 801.82],
  [70, 0.83, 9437.76],
  [62, 3.98, 8827.39],
  [61, 1.82, 7084.9],
  [57, 2.78, 6286.6],
  [56, 4.39, 14143.5],
  [56, 3.47, 6279.55],
  [52, 0.19, 12139.55],
  [52, 1.33, 1748.02],
  [51, 0.28, 5856.48],
  [49, 0.49, 1194.45],
  [41, 5.37, 8429.24],
  [41, 2.4, 19651.05],
  [39, 6.17, 10447.39],
  [37, 6.04, 10213.29],
  [37, 2.57, 1059.38],
  [36, 1.71, 2352.87],
  [36, 1.78, 6812.77],
  [33, 0.59, 17789.85],
  [30, 0.44, 83996.85],
  [30, 2.74, 1349.87],
  [25, 3.16, 4690.48],
];

const VSOP_L1: readonly VsopTerm[] = [
  [628331966747, 0, 0],
  [206059, 2.678235, 6283.07585],
  [4303, 2.6351, 12566.1517],
  [425, 1.59, 3.523],
  [119, 5.796, 26.298],
  [109, 2.966, 1577.344],
  [93, 2.59, 18849.23],
  [72, 1.14, 529.69],
  [68, 1.87, 398.15],
  [67, 4.41, 5507.55],
  [59, 2.89, 5223.69],
  [56, 2.17, 155.42],
  [45, 0.4, 796.3],
  [36, 0.47, 775.52],
  [29, 2.65, 7.11],
  [21, 5.34, 0.98],
  [19, 1.85, 5486.78],
  [19, 4.97, 213.3],
  [17, 2.99, 6275.96],
  [16, 0.03, 2544.31],
  [16, 1.43, 2146.17],
  [15, 1.21, 10977.08],
  [12, 2.83, 1748.02],
  [12, 3.26, 5088.63],
  [12, 5.27, 1194.45],
  [12, 2.08, 4694.0],
  [11, 0.77, 553.57],
  [10, 1.3, 6286.6],
  [10, 4.24, 1349.87],
  [9, 2.7, 242.73],
  [9, 5.64, 951.72],
  [8, 5.3, 2352.87],
  [6, 2.65, 9437.76],
  [6, 4.67, 4690.48],
];

const VSOP_L2: readonly VsopTerm[] = [
  [52919, 0, 0],
  [8720, 1.0721, 6283.0758],
  [309, 0.867, 12566.152],
  [27, 0.05, 3.52],
  [16, 5.19, 26.3],
  [16, 3.68, 155.42],
  [10, 0.76, 18849.23],
  [9, 2.06, 77713.77],
  [7, 0.83, 775.52],
  [5, 4.66, 1577.34],
  [4, 1.03, 7.11],
  [4, 3.44, 5573.14],
  [3, 5.14, 796.3],
  [3, 6.05, 5507.55],
  [3, 1.19, 242.73],
  [3, 6.12, 529.69],
  [3, 0.31, 398.15],
  [3, 2.28, 553.57],
  [2, 4.38, 5223.69],
  [2, 3.75, 0.98],
];

const VSOP_L3: readonly VsopTerm[] = [
  [289, 5.844, 6283.076],
  [35, 0, 0],
  [17, 5.49, 12566.15],
  [3, 5.2, 155.42],
  [1, 4.72, 3.52],
  [1, 5.3, 18849.23],
  [1, 5.97, 242.73],
];

const VSOP_L4: readonly VsopTerm[] = [
  [114, 3.142, 0],
  [8, 4.13, 6283.08],
  [1, 3.84, 12566.15],
];

const VSOP_L5: readonly VsopTerm[] = [[1, 3.14, 0]];

// Truncated VSOP87D Earth heliocentric radius R0..R4 (units of 10^-8 AU)
const VSOP_R0: readonly VsopTerm[] = [
  [100013989, 0, 0],
  [1670700, 3.0984635, 6283.07585],
  [13956, 3.05525, 12566.1517],
  [3084, 5.1985, 77713.7715],
  [1628, 1.1739, 5753.3849],
  [1576, 2.8469, 7860.4194],
  [925, 5.453, 11506.77],
  [542, 4.564, 3930.21],
  [472, 3.661, 5884.927],
  [346, 0.964, 5507.553],
  [329, 5.9, 5223.694],
  [307, 0.299, 5573.143],
  [243, 4.273, 11790.629],
  [212, 5.847, 1577.344],
  [186, 5.022, 10977.079],
  [175, 3.012, 18849.228],
  [110, 5.055, 5486.778],
  [98, 0.89, 6069.78],
  [86, 5.69, 15720.84],
  [86, 1.27, 161000.69],
  [65, 0.27, 17260.15],
  [63, 0.92, 529.69],
  [57, 2.01, 83996.85],
  [56, 5.24, 71430.7],
  [49, 3.25, 2544.31],
  [47, 2.58, 775.52],
  [45, 5.54, 9437.76],
  [43, 6.01, 6275.96],
  [39, 5.36, 4694.0],
  [38, 2.39, 8827.39],
  [37, 0.83, 19651.05],
  [37, 4.9, 12139.55],
  [36, 1.67, 12036.46],
  [35, 1.84, 2942.46],
  [33, 0.24, 7084.9],
  [32, 0.18, 5088.63],
  [32, 1.78, 398.15],
  [28, 1.21, 6286.6],
  [28, 1.9, 6279.55],
  [26, 4.59, 10447.39],
];

const VSOP_R1: readonly VsopTerm[] = [
  [103019, 1.10749, 6283.07585],
  [1721, 1.0644, 12566.1517],
  [702, 3.142, 0],
  [32, 1.02, 18849.23],
  [31, 2.84, 5507.55],
  [25, 1.32, 5223.69],
  [18, 1.42, 1577.34],
  [10, 5.91, 10977.08],
  [9, 1.42, 6275.96],
  [9, 0.27, 5486.78],
];

const VSOP_R2: readonly VsopTerm[] = [
  [4359, 5.7846, 6283.0758],
  [124, 5.579, 12566.152],
  [12, 3.14, 0],
  [9, 3.63, 77713.77],
  [6, 1.87, 5573.14],
  [3, 5.47, 18849.23],
];

const VSOP_R3: readonly VsopTerm[] = [
  [145, 4.273, 6283.076],
  [7, 3.92, 12566.15],
];

const VSOP_R4: readonly VsopTerm[] = [[4, 2.56, 6283.08]];

// Truncated VSOP87D Earth heliocentric latitude B0..B1 (units of 10^-8 rad)
const VSOP_B0: readonly VsopTerm[] = [
  [280, 3.199, 84334.662],
  [102, 5.422, 5507.553],
  [80, 3.88, 5223.69],
  [44, 3.7, 2352.87],
  [32, 4.0, 1577.34],
];

const VSOP_B1: readonly VsopTerm[] = [
  [9, 3.9, 5507.55],
  [6, 1.73, 5223.69],
];

function sumVsopSeries(terms: readonly VsopTerm[], tau: number): number {
  let sum = 0;
  for (const [a, b, c] of terms) {
    sum += a * Math.cos(b + c * tau);
  }
  return sum;
}

export interface SolarPosition {
  date: Date;
  /** Apparent geocentric ecliptic longitude in degrees [0, 360). */
  apparentLongitudeDeg: number;
  /** Apparent geocentric ecliptic latitude in degrees. */
  apparentLatitudeDeg: number;
  /** Heliocentric Earth-Sun distance in AU. */
  radiusAu: number;
  /** Geometric geocentric ecliptic longitude in mean equinox of date, degrees. */
  geometricLongitudeDeg: number;
  frame: "apparent_ecliptic_true_equinox_of_date";
  corrections: readonly ["fk5_offset", "nutation_dpsi", "stellar_aberration"];
  supportedRange: "1900-01-01..2100-12-31";
}

/**
 * Computes apparent geocentric solar ecliptic coordinates directly at Terrestrial Time (JD_TT).
 */
export function computeSolarPositionAtTt(jdTt: number, dateForMeta: Date = new Date(0)): SolarPosition {
  const T = (jdTt - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
  const tau = T / 10;
  const tau2 = tau * tau;
  const tau3 = tau2 * tau;
  const tau4 = tau3 * tau;
  const tau5 = tau4 * tau;

  const lRad =
    (sumVsopSeries(VSOP_L0, tau) +
      sumVsopSeries(VSOP_L1, tau) * tau +
      sumVsopSeries(VSOP_L2, tau) * tau2 +
      sumVsopSeries(VSOP_L3, tau) * tau3 +
      sumVsopSeries(VSOP_L4, tau) * tau4 +
      sumVsopSeries(VSOP_L5, tau) * tau5) /
    1e8;

  const rAu =
    (sumVsopSeries(VSOP_R0, tau) +
      sumVsopSeries(VSOP_R1, tau) * tau +
      sumVsopSeries(VSOP_R2, tau) * tau2 +
      sumVsopSeries(VSOP_R3, tau) * tau3 +
      sumVsopSeries(VSOP_R4, tau) * tau4) /
    1e8;

  const bRad =
    (sumVsopSeries(VSOP_B0, tau) + sumVsopSeries(VSOP_B1, tau) * tau) / 1e8;

  // Heliocentric -> Geocentric (mean equinox of date)
  const geoLonMeanDeg = normalizeDegrees(lRad * RAD_TO_DEG + 180);
  const geoLatMeanDeg = -(bRad * RAD_TO_DEG);

  // VSOP87 -> FK5 frame correction (Chapront & Francou)
  const lambdaPrimeDeg = geoLonMeanDeg - 1.397 * T - 0.00031 * T * T;
  const lambdaPrimeRad = lambdaPrimeDeg * DEG_TO_RAD;
  const fk5LonCorrArcsec = -0.09033;
  const fk5LatCorrArcsec =
    0.03916 * (Math.cos(lambdaPrimeRad) - Math.sin(lambdaPrimeRad));

  // Apparent position: add nutation dpsi and stellar aberration (-20.4898" / R)
  const nutation = computeNutationAtTt(jdTt, dateForMeta);
  const aberrationArcsec = -20.4898 / rAu;

  const apparentLongitudeDeg = normalizeDegrees(
    geoLonMeanDeg +
      (fk5LonCorrArcsec + aberrationArcsec) * ARCSEC_TO_DEG +
      nutation.dpsiDeg
  );
  const apparentLatitudeDeg =
    geoLatMeanDeg + fk5LatCorrArcsec * ARCSEC_TO_DEG;

  return {
    date: dateForMeta,
    apparentLongitudeDeg,
    apparentLatitudeDeg,
    radiusAu: rAu,
    geometricLongitudeDeg: geoLonMeanDeg,
    frame: "apparent_ecliptic_true_equinox_of_date",
    corrections: ["fk5_offset", "nutation_dpsi", "stellar_aberration"],
    supportedRange: "1900-01-01..2100-12-31",
  };
}

/**
 * Computes apparent geocentric solar ecliptic coordinates referred to the
 * true equinox of date using truncated VSOP87D + IAU 1980 nutation.
 */
export function computeSolarPosition(date: Date): SolarPosition {
  const { jdTt } = utcToTerrestrialTime(date);
  return computeSolarPositionAtTt(jdTt, date);
}
