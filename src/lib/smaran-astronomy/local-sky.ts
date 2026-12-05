/**
 * SMARAN Independent Astronomical Engine — Local Sky, Sidereal Time & Sunrise/Sunset
 *
 * Clean-room TypeScript implementation of:
 * - Geodetic observer validation (latitude, longitude, elevationMeters, IANA timezone)
 * - IANA local civil midnight <-> UTC conversion (immune to host TZ & DST)
 * - Greenwich Mean/Apparent Sidereal Time (GMST/GAST) & Local Apparent Sidereal Time (LST)
 * - Ecliptic -> Equatorial coordinate transformation (true equinox of date)
 * - Solar hour angle & iterative topocentric sunrise/sunset solver
 * - Polar day, polar night, and no-crossing detection
 *
 * Sunrise/Sunset Conventions (NOAA / USNO):
 * - Solar limb: upper solar limb crossing geometric horizon (0 deg)
 * - Atmospheric refraction: 34 arcmin at sea level (1013.25 hPa, 10 C)
 * - Solar semidiameter: 16 arcmin (combined center altitude = -50 arcmin = -0.833333 deg)
 * - Elevation dip: -0.0293 deg * sqrt(max(0, elevationMeters))
 * - Search anchor: 00:00:00 local civil time in observer's IANA timezone
 */

import {
  computeNutationAtTt,
  DEG_TO_RAD,
  normalizeDegrees,
  RAD_TO_DEG,
} from "./nutation";
import { computeSolarPositionAtTt } from "./solar-theory";
import {
  DAYS_PER_JULIAN_CENTURY,
  dateToJulianDayUtc,
  J2000_JD,
  julianDayUtcToDate,
  MS_PER_DAY,
  SECONDS_PER_DAY,
  utcToTerrestrialTime,
} from "./time-scales";

export interface GeodeticObserver {
  /** Geodetic latitude in degrees [-90, 90] (North positive). */
  latitude: number;
  /** Geodetic longitude in degrees [-180, 180] (East positive). */
  longitude: number;
  /** Elevation above sea level / local terrain in meters (default 0). */
  elevationMeters?: number;
  /** IANA timezone identifier (e.g., "Asia/Kolkata", "America/New_York"). */
  timezone: string;
}

export interface EquatorialCoordinates {
  rightAscensionDeg: number; // [0, 360)
  declinationDeg: number; // [-90, 90]
  frame: "apparent_equatorial_true_equator_of_date";
}

export interface SiderealTimeResult {
  date: Date;
  gmstDeg: number;
  gastDeg: number;
  lstDeg: number | null;
  frame: "true_equinox_of_date";
}

export type DaylightStatus = "normal" | "polar_day" | "polar_night" | "no_crossing";

export interface SolarHourAngleResult {
  cosH0: number;
  hourAngleDeg: number | null;
  status: DaylightStatus;
}

export interface LocalSunriseSunsetResult {
  date: string; // YYYY-MM-DD
  timezone: string;
  observer: GeodeticObserver;
  localMidnightUtc: Date;
  solarTransitUtc: Date;
  sunrise: Date | null;
  sunset: Date | null;
  daylightStatus: DaylightStatus;
  convention: {
    solarLimb: "upper_limb";
    refractionArcmin: 34;
    semidiameterArcmin: 16;
    horizonAltitudeDeg: number;
    elevationMeters: number;
    searchAnchor: "local_civil_midnight_iana";
  };
}

export function validateObserver(observer: GeodeticObserver): Required<GeodeticObserver> {
  const { latitude, longitude, elevationMeters = 0, timezone } = observer;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError(`Latitude must be in [-90, 90], received ${latitude}`);
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError(`Longitude must be in [-180, 180], received ${longitude}`);
  }
  if (!Number.isFinite(elevationMeters) || elevationMeters < -500 || elevationMeters > 10000) {
    throw new RangeError(`Elevation must be in [-500, 10000] m, received ${elevationMeters}`);
  }
  if (typeof timezone !== "string" || timezone.trim().length === 0) {
    throw new RangeError("Timezone must be a non-empty IANA timezone identifier");
  }
  // Validate IANA timezone string
  new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  return { latitude, longitude, elevationMeters, timezone };
}

/**
 * Converts a civil YYYY-MM-DD date at 00:00:00 in `timezone` to its exact UTC Date,
 * accounting for DST transitions cleanly.
 */
export function localCivilMidnightToUtc(dateStr: string, timezone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new RangeError(`Invalid YYYY-MM-DD civil date string: "${dateStr}"`);
  }
  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);

  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  if (
    month < 1 ||
    month > 12 ||
    utcGuess.getUTCFullYear() !== year ||
    utcGuess.getUTCMonth() !== month - 1 ||
    utcGuess.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid civil calendar date: "${dateStr}"`);
  }
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const toOffsetMs = (probeUtc: Date): number => {
    const parts = fmt.formatToParts(probeUtc);
    const get = (t: Intl.DateTimeFormatPartTypes) =>
      Number.parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
    const localAsUtc = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour") % 24,
      get("minute"),
      get("second")
    );
    return localAsUtc - probeUtc.getTime();
  };

  // Two-pass refinement handles DST transitions occurring between midnight UTC and local midnight
  const firstPass = new Date(utcGuess.getTime() - toOffsetMs(utcGuess));
  return new Date(utcGuess.getTime() - toOffsetMs(firstPass));
}

export function formatLocalDateInTimezone(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Converts apparent ecliptic (longitude, latitude) in degrees to apparent
 * equatorial (right ascension, declination) in degrees, using true obliquity.
 */
export function eclipticToEquatorial(
  lonDeg: number,
  latDeg: number,
  trueObliquityDeg: number
): EquatorialCoordinates {
  const lam = lonDeg * DEG_TO_RAD;
  const bet = latDeg * DEG_TO_RAD;
  const eps = trueObliquityDeg * DEG_TO_RAD;

  const sinLam = Math.sin(lam);
  const cosLam = Math.cos(lam);
  const sinBet = Math.sin(bet);
  const cosBet = Math.cos(bet);
  const sinEps = Math.sin(eps);
  const cosEps = Math.cos(eps);

  const y = sinLam * cosEps - Math.tan(bet) * sinEps;
  const x = cosLam;
  const raDeg = normalizeDegrees(Math.atan2(y, x) * RAD_TO_DEG);

  const sinDec = Math.max(-1, Math.min(1, sinBet * cosEps + cosBet * sinEps * sinLam));
  const decDeg = Math.asin(sinDec) * RAD_TO_DEG;

  return {
    rightAscensionDeg: raDeg,
    declinationDeg: decDeg,
    frame: "apparent_equatorial_true_equator_of_date",
  };
}

/**
 * Computes Greenwich Mean Sidereal Time (GMST), Greenwich Apparent Sidereal Time
 * (GAST), and optional Local Apparent Sidereal Time (LST) in degrees [0, 360).
 * Uses USNO Circular 179 / IAU 1982 GMST formula + equation of the equinoxes.
 */
export function computeSiderealTime(
  date: Date,
  longitudeDeg?: number
): SiderealTimeResult {
  const jdUt1 = dateToJulianDayUtc(date);
  const d = jdUt1 - J2000_JD;
  const { julianCenturiesT: T } = utcToTerrestrialTime(date);
  const T2 = T * T;
  const T3 = T2 * T;

  const gmstDeg = normalizeDegrees(
    280.46061837 +
      360.98564736629 * d +
      0.000387933 * T2 -
      T3 / 38710000
  );

  const nutation = computeNutationAtTt(
    J2000_JD + T * DAYS_PER_JULIAN_CENTURY,
    date
  );
  const equationOfEquinoxesDeg =
    nutation.dpsiDeg * Math.cos(nutation.trueObliquityDeg * DEG_TO_RAD);
  const gastDeg = normalizeDegrees(gmstDeg + equationOfEquinoxesDeg);
  const lstDeg =
    longitudeDeg !== undefined ? normalizeDegrees(gastDeg + longitudeDeg) : null;

  return {
    date,
    gmstDeg,
    gastDeg,
    lstDeg,
    frame: "true_equinox_of_date",
  };
}

/**
 * Computes solar hour angle H0 (in degrees, [0, 180]) for target altitude `h0Deg`.
 * Detects polar day (cosH0 < -1) and polar night (cosH0 > 1).
 */
export function computeSolarHourAngle(
  latitudeDeg: number,
  declinationDeg: number,
  targetAltitudeDeg: number
): SolarHourAngleResult {
  const phi = latitudeDeg * DEG_TO_RAD;
  const delta = declinationDeg * DEG_TO_RAD;
  const h0 = targetAltitudeDeg * DEG_TO_RAD;

  const denom = Math.cos(phi) * Math.cos(delta);
  if (Math.abs(denom) < 1e-12) {
    // At exact +/- 90 deg pole: continuous daylight or night based on declination sign
    const sameHemisphere = latitudeDeg * declinationDeg >= 0;
    return {
      cosH0: sameHemisphere ? -2 : 2,
      hourAngleDeg: null,
      status: sameHemisphere ? "polar_day" : "polar_night",
    };
  }

  const cosH0 = (Math.sin(h0) - Math.sin(phi) * Math.sin(delta)) / denom;
  if (cosH0 < -1) {
    return { cosH0, hourAngleDeg: null, status: "polar_day" };
  }
  if (cosH0 > 1) {
    return { cosH0, hourAngleDeg: null, status: "polar_night" };
  }

  return {
    cosH0,
    hourAngleDeg: Math.acos(cosH0) * RAD_TO_DEG,
    status: "normal",
  };
}

function wrapDeltaDeg180(deg: number): number {
  let d = ((deg % 360) + 360) % 360;
  if (d >= 180) d -= 360;
  return d;
}

/**
 * Iterative topocentric sunrise, solar transit, and sunset solver for a civil
 * YYYY-MM-DD date in `observer.timezone`.
 */
export function computeLocalSunriseSunset(
  dateStr: string,
  observer: GeodeticObserver
): LocalSunriseSunsetResult {
  const obs = validateObserver(observer);
  const localMidnightUtc = localCivilMidnightToUtc(dateStr, obs.timezone);
  const dipDeg = 0.0293 * Math.sqrt(Math.max(0, obs.elevationMeters));
  const horizonAltitudeDeg = -(50 / 60) - dipDeg; // -50' (34' refraction + 16' semidiameter) - dip

  // Start initial solar transit estimate at local solar noon (~12:00 - lon/15h from 00:00 UTC,
  // normalized into [localMidnightUtc, localMidnightUtc + 24h))
  const approxNoonMs =
    localMidnightUtc.getTime() +
    12 * 3600 * 1000 -
    (obs.longitude / 15) * 3600 * 1000;

  // Put initial transit guess near middle of the civil day
  let transitMs = localMidnightUtc.getTime() + 12 * 3600 * 1000;
  if (Math.abs(approxNoonMs - transitMs) < 6 * 3600 * 1000) {
    transitMs = approxNoonMs;
  }

  const evalSolarEq = (ms: number) => {
    const dt = new Date(ms);
    const { jdTt } = utcToTerrestrialTime(dt);
    const sun = computeSolarPositionAtTt(jdTt, dt);
    const nut = computeNutationAtTt(jdTt, dt);
    const eq = eclipticToEquatorial(
      sun.apparentLongitudeDeg,
      sun.apparentLatitudeDeg,
      nut.trueObliquityDeg
    );
    const st = computeSiderealTime(dt, obs.longitude);
    return { eq, st, dt };
  };

  // Refine solar transit (local hour angle = 0)
  for (let i = 0; i < 4; i++) {
    const { eq, st } = evalSolarEq(transitMs);
    const lhaDeg = wrapDeltaDeg180((st.lstDeg ?? 0) - eq.rightAscensionDeg);
    transitMs -= (lhaDeg / 360.98564736629) * MS_PER_DAY;
  }
  const solarTransitUtc = new Date(Math.round(transitMs));

  const refineEvent = (isRise: boolean): { instant: Date | null; status: DaylightStatus } => {
    const sign = isRise ? -1 : 1;
    // Initial estimate using declination at transit
    const transitEval = evalSolarEq(transitMs);
    const initialHa = computeSolarHourAngle(
      obs.latitude,
      transitEval.eq.declinationDeg,
      horizonAltitudeDeg
    );
    if (initialHa.status !== "normal" || initialHa.hourAngleDeg === null) {
      return { instant: null, status: initialHa.status };
    }

    let eventMs = transitMs + sign * (initialHa.hourAngleDeg / 360) * MS_PER_DAY;

    for (let i = 0; i < 5; i++) {
      const { eq, st } = evalSolarEq(eventMs);
      const ha = computeSolarHourAngle(obs.latitude, eq.declinationDeg, horizonAltitudeDeg);
      if (ha.status !== "normal" || ha.hourAngleDeg === null) {
        return { instant: null, status: ha.status };
      }

      const targetLhaDeg = sign * ha.hourAngleDeg;
      const actualLhaDeg = wrapDeltaDeg180((st.lstDeg ?? 0) - eq.rightAscensionDeg);
      const diffDeg = wrapDeltaDeg180(actualLhaDeg - targetLhaDeg);
      eventMs -= (diffDeg / 360.98564736629) * MS_PER_DAY;
    }

    const candidate = new Date(Math.round(eventMs));
    // Verify the crossing occurs on the requested civil date (no-crossing guard)
    const civilDayEndMs = localMidnightUtc.getTime() + SECONDS_PER_DAY * 1000;
    if (candidate.getTime() < localMidnightUtc.getTime() - 60_000 ||
        candidate.getTime() > civilDayEndMs + 60_000) {
      return { instant: null, status: "no_crossing" };
    }
    return { instant: candidate, status: "normal" };
  };

  const riseRes = refineEvent(true);
  const setRes = refineEvent(false);

  const daylightStatus: DaylightStatus =
    riseRes.status !== "normal"
      ? riseRes.status
      : setRes.status !== "normal"
        ? setRes.status
        : "normal";

  // Silence unused import lint if julianDayUtcToDate isn't needed directly
  void julianDayUtcToDate;

  return {
    date: dateStr,
    timezone: obs.timezone,
    observer: obs,
    localMidnightUtc,
    solarTransitUtc,
    sunrise: riseRes.instant,
    sunset: setRes.instant,
    daylightStatus,
    convention: {
      solarLimb: "upper_limb",
      refractionArcmin: 34,
      semidiameterArcmin: 16,
      horizonAltitudeDeg,
      elevationMeters: obs.elevationMeters,
      searchAnchor: "local_civil_midnight_iana",
    },
  };
}
