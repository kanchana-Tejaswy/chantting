/**
 * SMARAN (स्मरण) — Astronomical Calculation Adapter (`astronomy-engine`)
 *
 * Wraps `astronomy-engine` (MIT License, Copyright (c) 2019-2023 Don Cross)
 * with explicit coordinate-frame, correction, and sunrise/sunset conventions.
 *
 * IMPORTANT: This module computes purely astronomical quantities (tropical
 * longitudes, elongation, sunrise/sunset, lunar phases, and nutation).
 * It does NOT compute Vedic Ayanamsa, festival observances, or fasting rules.
 */

import * as Astronomy from "astronomy-engine";

export type EclipticFrame =
  | "apparent_ecliptic_true_equinox_of_date"
  | "geometric_ecliptic_j2000";

export type CoordinateCorrection =
  | "light_time"
  | "stellar_aberration"
  | "nutation"
  | "precession";

export interface SunPositionResult {
  date: Date;
  /** Ecliptic longitude in degrees [0, 360). */
  elon: number;
  /** Ecliptic latitude in degrees. */
  elat: number;
  /** Reference frame of the returned coordinates. */
  frame: EclipticFrame;
  /** Physical corrections applied to the coordinates. */
  corrections: readonly CoordinateCorrection[];
}

export interface MoonPositionResult {
  date: Date;
  /** Geocentric ecliptic longitude in degrees [0, 360). */
  lon: number;
  /** Geocentric ecliptic latitude in degrees. */
  lat: number;
  /** Geocentric distance in kilometers. */
  distanceKm: number;
  /** Reference frame of the returned coordinates. */
  frame: EclipticFrame;
  /** Physical corrections applied to the coordinates. */
  corrections: readonly CoordinateCorrection[];
}

export interface EarthNutationResult {
  date: Date;
  /** Terrestrial Time days since J2000.0 (2000-01-01T12:00:00 TT). */
  ttDaysSinceJ2000: number;
  /** Terrestrial Time Julian centuries since J2000.0 (tt / 36525). */
  ttJulianCenturies: number;
  /** Nutation in longitude (delta psi) in arcseconds. */
  dpsiArcsec: number;
  /** Nutation in obliquity (delta epsilon) in arcseconds. */
  depsArcsec: number;
  /** Mean obliquity of the ecliptic in degrees. */
  meanObliquityDeg: number;
  /** True obliquity of the ecliptic in degrees. */
  trueObliquityDeg: number;
}

export interface GeographicObserver {
  latitude: number;
  longitude: number;
  /** Observer elevation above local terrain/sea level in meters (default 0). */
  elevationMeters?: number;
  /** IANA timezone identifier (e.g., "Asia/Kolkata", "America/New_York"). */
  timezone: string;
}

export interface SunriseSunsetConvention {
  /** Upper solar limb crossing geometric horizon (0 deg). */
  solarLimb: "upper_limb";
  /** Standard atmospheric refraction (~34 arcmin) + solar semidiameter (~16 arcmin). */
  refractionModel: "standard_usno_34_arcmin_center_at_minus_50_arcmin";
  elevationMeters: number;
  searchAnchor: "local_civil_midnight_iana";
}

export interface SunriseSunsetResult {
  date: string; // YYYY-MM-DD
  timezone: string;
  sunrise: Date | null;
  sunset: Date | null;
  convention: SunriseSunsetConvention;
}

export interface AstronomicalTithi {
  /** Continuous Tithi index 1..30 (1..15 Shukla, 16..30 Krishna). */
  tithiIndex1to30: number;
  /** Paksha-relative Tithi number 1..15. */
  tithiNumber: number;
  paksha: "shukla" | "krishna";
  /** Moon-Sun ecliptic elongation in degrees [0, 360). */
  elongationDeg: number;
  /** Fraction elapsed within the current 12-degree Tithi [0, 1). */
  progressFraction: number;
  frame: EclipticFrame;
}

export interface AstronomicalWindow {
  start: Date;
  end: Date;
}

export function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Signed angular difference (a - b) wrapped into [-180, 180).
 */
export function signedAngleDiffDeg(aDeg: number, bDeg: number): number {
  let diff = normalizeDegrees(aDeg) - normalizeDegrees(bDeg);
  if (diff >= 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

/**
 * Converts a YYYY-MM-DD civil date string at 00:00:00 in the given IANA timezone
 * into its corresponding UTC Date instant.
 */
export function localCivilMidnightToUtc(dateStr: string, timezone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: "${dateStr}"`);
  }
  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);

  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(utcGuess);

  const getPart = (type: Intl.DateTimeFormatPartTypes): number =>
    Number.parseInt(parts.find((p) => p.type === type)?.value ?? "0", 10);

  const localHour = getPart("hour") % 24;
  const localAsUtcMs = Date.UTC(
    getPart("year"),
    getPart("month") - 1,
    getPart("day"),
    localHour,
    getPart("minute"),
    getPart("second")
  );

  const offsetMs = localAsUtcMs - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

/**
 * Apparent geocentric Sun ecliptic coordinates referred to the true equinox of date.
 * Includes light-time, stellar aberration, precession, and nutation.
 */
export function getSunPosition(date: Date): SunPositionResult {
  const pos = Astronomy.SunPosition(date);
  return {
    date,
    elon: normalizeDegrees(pos.elon),
    elat: pos.elat,
    frame: "apparent_ecliptic_true_equinox_of_date",
    corrections: ["light_time", "stellar_aberration", "nutation", "precession"],
  };
}

/**
 * Geometric geocentric Sun ecliptic coordinates in the J2000 mean ecliptic frame
 * (no stellar aberration, no precession/nutation of date). Useful when transforming
 * from J2000 reference frames.
 */
export function getSunGeometricJ2000Position(date: Date): SunPositionResult {
  const vec = Astronomy.GeoVector(Astronomy.Body.Sun, date, false);
  const ecl = Astronomy.Ecliptic(vec);
  return {
    date,
    elon: normalizeDegrees(ecl.elon),
    elat: ecl.elat,
    frame: "geometric_ecliptic_j2000",
    corrections: [],
  };
}

/**
 * Apparent geocentric Moon ecliptic coordinates referred to the true equinox of date.
 * Uses `EclipticGeoMoon`, which applies light-time, precession, and nutation.
 */
export function getMoonPosition(date: Date): MoonPositionResult {
  const moon = Astronomy.EclipticGeoMoon(date);
  const kmPerAu = Astronomy.KM_PER_AU;
  return {
    date,
    lon: normalizeDegrees(moon.lon),
    lat: moon.lat,
    distanceKm: moon.dist * kmPerAu,
    frame: "apparent_ecliptic_true_equinox_of_date",
    corrections: ["light_time", "nutation", "precession"],
  };
}

/**
 * Returns Earth obliquity and nutation terms (`dpsi`, `deps`) in Terrestrial Time.
 */
export function getEarthNutation(date: Date): EarthNutationResult {
  const astroTime = Astronomy.MakeTime(date);
  const tilt = Astronomy.e_tilt(astroTime);
  return {
    date,
    ttDaysSinceJ2000: astroTime.tt,
    ttJulianCenturies: astroTime.tt / 36525.0,
    dpsiArcsec: tilt.dpsi,
    depsArcsec: tilt.deps,
    meanObliquityDeg: tilt.mobl,
    trueObliquityDeg: tilt.tobl,
  };
}

/**
 * Computes local sunrise and sunset for a civil YYYY-MM-DD date and observer.
 *
 * Conventions:
 * - Upper solar limb crossing geometric horizon (0 deg) with standard 34'
 *   atmospheric refraction + 16' solar semidiameter (-50' center altitude).
 * - Search starts at 00:00:00 local civil time in `observer.timezone` so
 *   early-morning sunrises before 05:30 IST (00:00 UTC) are never skipped.
 */
export function getLocalSunriseSunset(
  dateStr: string,
  observer: GeographicObserver
): SunriseSunsetResult {
  const elevationMeters = observer.elevationMeters ?? 0;
  const astroObserver = new Astronomy.Observer(
    observer.latitude,
    observer.longitude,
    elevationMeters
  );
  const localMidnightUtc = localCivilMidnightToUtc(dateStr, observer.timezone);

  const rise = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    astroObserver,
    +1,
    localMidnightUtc,
    1.5,
    elevationMeters
  );

  const set = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    astroObserver,
    -1,
    rise ? rise.date : localMidnightUtc,
    1.5,
    elevationMeters
  );

  return {
    date: dateStr,
    timezone: observer.timezone,
    sunrise: rise ? rise.date : null,
    sunset: set ? set.date : null,
    convention: {
      solarLimb: "upper_limb",
      refractionModel: "standard_usno_34_arcmin_center_at_minus_50_arcmin",
      elevationMeters,
      searchAnchor: "local_civil_midnight_iana",
    },
  };
}

/**
 * Searches forward or backward for an exact lunar phase angle:
 * 0 = New Moon, 90 = First Quarter, 180 = Full Moon, 270 = Third Quarter.
 */
export function searchMoonPhase(
  targetPhaseDeg: number,
  startDate: Date,
  limitDays: number
): Date | null {
  const result = Astronomy.SearchMoonPhase(
    normalizeDegrees(targetPhaseDeg),
    startDate,
    limitDays
  );
  return result ? result.date : null;
}

/**
 * Computes Moon-Sun ecliptic elongation in degrees [0, 360) using compatible
 * apparent geocentric ecliptic coordinates of true equinox of date.
 */
export function getMoonSunElongationDeg(date: Date): number {
  const sun = getSunPosition(date);
  const moon = getMoonPosition(date);
  return normalizeDegrees(moon.lon - sun.elon);
}

/**
 * Computes the purely astronomical Tithi at `date` (not a festival/fasting rule).
 */
export function getAstronomicalTithiAt(date: Date): AstronomicalTithi {
  const elongationDeg = getMoonSunElongationDeg(date);
  const zeroBased = Math.floor(elongationDeg / 12); // 0..29
  const tithiIndex1to30 = zeroBased + 1;
  const paksha = zeroBased < 15 ? "shukla" : "krishna";
  const tithiNumber = (zeroBased % 15) + 1;
  const progressFraction = (elongationDeg - zeroBased * 12) / 12;

  return {
    tithiIndex1to30,
    tithiNumber,
    paksha,
    elongationDeg,
    progressFraction,
    frame: "apparent_ecliptic_true_equinox_of_date",
  };
}

/**
 * Bisection solver finding the UTC instant within [startMs, endMs] where a
 * monotonically increasing ecliptic longitude/elongation function crosses `targetDeg`.
 */
export function findEclipticCrossing(
  longitudeDegFn: (date: Date) => number,
  targetDeg: number,
  startMs: number,
  endMs: number,
  iterations = 45
): Date {
  let lo = startMs;
  let hi = endMs;
  let fLo = signedAngleDiffDeg(longitudeDegFn(new Date(lo)), targetDeg);

  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    const fMid = signedAngleDiffDeg(longitudeDegFn(new Date(mid)), targetDeg);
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
 * Finds the exact start and end UTC instants of a given Tithi (1..30)
 * near `approxDate` by scanning +/- 48 hours in 2-hour steps and bisecting.
 */
export function findTithiBoundaries(
  tithiIndex1to30: number,
  approxDate: Date
): AstronomicalWindow | null {
  if (tithiIndex1to30 < 1 || tithiIndex1to30 > 30) {
    throw new Error(`Invalid tithiIndex1to30: ${tithiIndex1to30}`);
  }
  const startDeg = (tithiIndex1to30 - 1) * 12;
  const endDeg = (tithiIndex1to30 * 12) % 360;

  const baseMs = approxDate.getTime();
  const stepMs = 2 * 3600 * 1000;
  let start: Date | null = null;
  let end: Date | null = null;

  for (let t = baseMs - 48 * 3600 * 1000; t < baseMs + 48 * 3600 * 1000; t += stepMs) {
    const e1 = getMoonSunElongationDeg(new Date(t));
    const e2 = getMoonSunElongationDeg(new Date(t + stepMs));

    const s1 = signedAngleDiffDeg(e1, startDeg);
    const s2 = signedAngleDiffDeg(e2, startDeg);
    if (s1 <= 0 && s2 > 0 && s2 - s1 > 0 && s2 - s1 < 30) {
      start = findEclipticCrossing(getMoonSunElongationDeg, startDeg, t, t + stepMs);
    }

    const f1 = signedAngleDiffDeg(e1, endDeg);
    const f2 = signedAngleDiffDeg(e2, endDeg);
    if (f1 <= 0 && f2 > 0 && f2 - f1 > 0 && f2 - f1 < 30) {
      end = findEclipticCrossing(getMoonSunElongationDeg, endDeg, t, t + stepMs);
    }
  }

  if (!start || !end) return null;
  return { start, end };
}
