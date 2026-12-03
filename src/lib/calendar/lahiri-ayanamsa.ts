/**
 * SMARAN (स्मरण) — Time-Dependent Lahiri (Chitra Paksha) Ayanamsa & Sidereal Coordinates
 *
 * Implements time-dependent Chitra Paksha (Lahiri) Ayanamsa in Terrestrial Time
 * (Julian centuries from J2000.0), paired with nutation in longitude (delta psi)
 * so that sidereal coordinates remain in a consistent true-equinox-of-date frame
 * with `astronomy-engine`'s `SunPosition` and `EclipticGeoMoon`.
 *
 * IMPORTANT: Purely astronomical sidereal calculations (Ayanamsa, sidereal Sun/Moon
 * longitudes, solar Sankranti ingress, and Nakshatra boundaries). Does NOT encode
 * regional festival observances or Ekadashi fasting rules.
 */

import {
  findEclipticCrossing,
  getEarthNutation,
  getMoonPosition,
  getSunPosition,
  normalizeDegrees,
  signedAngleDiffDeg,
  type AstronomicalWindow,
} from "./astronomy-adapter";

export const NAKSHATRA_NAMES = [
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

/**
 * Apparent (true-equinox) Chitra Paksha (Lahiri) Ayanamsa at J2000.0
 * (2000-01-01T12:00:00 TT): 23 deg 51 min 25.5324 sec = 85885.5324 arcseconds
 * (Indian Astronomical Ephemeris / Swiss Ephemeris SE_SIDM_LAHIRI).
 *
 * Subtracting nutation in longitude at J2000.0 yields the corresponding mean
 * Ayanamsa at J2000.0 (~23 deg 51 min 39.57 sec), avoiding double-counting
 * J2000 nutation when adding `dpsi(t)` for true equinox of date.
 * Precession polynomial in longitude follows IAU 1976 general precession.
 */
const LAHIRI_J2000_TRUE_ARCSEC = 23 * 3600 + 51 * 60 + 25.5324;
const LAHIRI_J2000_DPSI_ARCSEC = getEarthNutation(new Date("2000-01-01T12:00:00Z")).dpsiArcsec;
const LAHIRI_J2000_MEAN_ARCSEC = LAHIRI_J2000_TRUE_ARCSEC - LAHIRI_J2000_DPSI_ARCSEC;

export interface LahiriAyanamsaResult {
  date: Date;
  ttJulianCenturies: number;
  meanAyanamsaDeg: number;
  nutationLongitudeArcsec: number;
  trueAyanamsaDeg: number;
}

/**
 * Computes time-dependent mean and true Chitra Paksha (Lahiri) Ayanamsa in degrees.
 *
 * - `meanAyanamsaDeg` is referred to the mean equinox of date.
 * - `trueAyanamsaDeg` adds nutation in longitude (`dpsi`) so it matches apparent
 *   tropical coordinates referred to the true equinox of date.
 */
export function getLahiriAyanamsa(date: Date): LahiriAyanamsaResult {
  const { ttJulianCenturies: T, dpsiArcsec } = getEarthNutation(date);
  const meanArcsec =
    LAHIRI_J2000_MEAN_ARCSEC +
    5029.0966 * T +
    1.11161 * T * T -
    0.000113 * T * T * T;

  const meanAyanamsaDeg = meanArcsec / 3600;
  const trueAyanamsaDeg = (meanArcsec + dpsiArcsec) / 3600;

  return {
    date,
    ttJulianCenturies: T,
    meanAyanamsaDeg,
    nutationLongitudeArcsec: dpsiArcsec,
    trueAyanamsaDeg,
  };
}

/**
 * Sidereal (Nirayana) Sun longitude in degrees [0, 360) using apparent Sun
 * longitude minus True Lahiri Ayanamsa (compatible true-equinox-of-date frames).
 */
export function getSiderealSunLongitude(date: Date): number {
  const sun = getSunPosition(date);
  const ayanamsa = getLahiriAyanamsa(date);
  return normalizeDegrees(sun.elon - ayanamsa.trueAyanamsaDeg);
}

/**
 * Sidereal (Nirayana) Moon longitude in degrees [0, 360) using apparent Moon
 * longitude minus True Lahiri Ayanamsa (compatible true-equinox-of-date frames).
 */
export function getSiderealMoonLongitude(date: Date): number {
  const moon = getMoonPosition(date);
  const ayanamsa = getLahiriAyanamsa(date);
  return normalizeDegrees(moon.lon - ayanamsa.trueAyanamsaDeg);
}

export interface SiderealNakshatra {
  index1to27: number;
  name: (typeof NAKSHATRA_NAMES)[number];
  pada: 1 | 2 | 3 | 4;
  siderealMoonLonDeg: number;
}

const NAKSHATRA_SPAN_DEG = 360 / 27; // 13 deg 20 min

/**
 * Computes the lunar sidereal Nakshatra (1..27) and Pada (1..4) at `date`.
 */
export function getSiderealNakshatraAt(date: Date): SiderealNakshatra {
  const siderealMoonLonDeg = getSiderealMoonLongitude(date);
  const zeroBased = Math.floor(siderealMoonLonDeg / NAKSHATRA_SPAN_DEG) % 27;
  const offsetInNakshatra = siderealMoonLonDeg - zeroBased * NAKSHATRA_SPAN_DEG;
  const pada = (Math.floor(offsetInNakshatra / (NAKSHATRA_SPAN_DEG / 4)) + 1) as 1 | 2 | 3 | 4;

  return {
    index1to27: zeroBased + 1,
    name: NAKSHATRA_NAMES[zeroBased]!,
    pada,
    siderealMoonLonDeg,
  };
}

/**
 * Finds the exact UTC instant of a solar sidereal ingress (Sankranti) where
 * sidereal Sun longitude crosses `targetSiderealDeg` (e.g. 0 = Mesha, 270 = Makara)
 * within +/- 48 hours of `approxDate`.
 */
export function findSolarSiderealIngress(
  targetSiderealDeg: number,
  approxDate: Date
): Date | null {
  const target = normalizeDegrees(targetSiderealDeg);
  const baseMs = approxDate.getTime();
  const stepMs = 4 * 3600 * 1000;

  for (let t = baseMs - 48 * 3600 * 1000; t < baseMs + 48 * 3600 * 1000; t += stepMs) {
    const l1 = getSiderealSunLongitude(new Date(t));
    const l2 = getSiderealSunLongitude(new Date(t + stepMs));
    const d1 = signedAngleDiffDeg(l1, target);
    const d2 = signedAngleDiffDeg(l2, target);

    if (d1 <= 0 && d2 > 0 && d2 - d1 > 0 && d2 - d1 < 10) {
      return findEclipticCrossing(getSiderealSunLongitude, target, t, t + stepMs);
    }
  }
  return null;
}

/**
 * Finds the exact start and end UTC instants of a Nakshatra (1..27) near `approxDate`.
 */
export function findNakshatraBoundaries(
  nakshatraIndex1to27: number,
  approxDate: Date
): AstronomicalWindow | null {
  if (nakshatraIndex1to27 < 1 || nakshatraIndex1to27 > 27) {
    throw new Error(`Invalid nakshatraIndex1to27: ${nakshatraIndex1to27}`);
  }
  const startDeg = (nakshatraIndex1to27 - 1) * NAKSHATRA_SPAN_DEG;
  const endDeg = (nakshatraIndex1to27 * NAKSHATRA_SPAN_DEG) % 360;

  const baseMs = approxDate.getTime();
  const stepMs = 2 * 3600 * 1000;
  let start: Date | null = null;
  let end: Date | null = null;

  for (let t = baseMs - 48 * 3600 * 1000; t < baseMs + 48 * 3600 * 1000; t += stepMs) {
    const l1 = getSiderealMoonLongitude(new Date(t));
    const l2 = getSiderealMoonLongitude(new Date(t + stepMs));

    const s1 = signedAngleDiffDeg(l1, startDeg);
    const s2 = signedAngleDiffDeg(l2, startDeg);
    if (s1 <= 0 && s2 > 0 && s2 - s1 > 0 && s2 - s1 < 30) {
      start = findEclipticCrossing(getSiderealMoonLongitude, startDeg, t, t + stepMs);
    }

    const f1 = signedAngleDiffDeg(l1, endDeg);
    const f2 = signedAngleDiffDeg(l2, endDeg);
    if (f1 <= 0 && f2 > 0 && f2 - f1 > 0 && f2 - f1 < 30) {
      end = findEclipticCrossing(getSiderealMoonLongitude, endDeg, t, t + stepMs);
    }
  }

  if (!start || !end) return null;
  return { start, end };
}
