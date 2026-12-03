/**
 * SMARAN Independent Astronomical Engine — Time Scales
 *
 * Clean-room TypeScript implementation of Gregorian <-> Julian Day conversions,
 * leap-year rules, UTC -> Terrestrial Time (TT), and NASA Espenak & Meeus
 * (NASA/TP-2006-214141) Delta-T polynomials.
 *
 * Units:
 * - Julian Day (`jdUtc`, `jdTt`): days since -4712-01-01T12:00:00 (Julian proleptic noon)
 * - `deltaTSeconds`: seconds (TT - UT1, with |UT1 - UTC| < 0.9 s)
 * - `julianCenturiesT`: Julian centuries of 36525 days since J2000.0 (JD 2451545.0 TT)
 * - `julianMillenniaTau`: Julian millennia (T / 10) since J2000.0
 *
 * Supported range: 1900-01-01 to 2100-12-31 (also supports proleptic Gregorian
 * conversion for negative and positive Julian Days within JavaScript safe bounds).
 */

export const J2000_JD = 2451545.0;
export const UNIX_EPOCH_JD = 2440587.5;
export const MS_PER_DAY = 86_400_000;
export const SECONDS_PER_DAY = 86_400;
export const DAYS_PER_JULIAN_CENTURY = 36_525;

export const SUPPORTED_MIN_YEAR = 1900;
export const SUPPORTED_MAX_YEAR = 2100;

export interface GregorianDateTime {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  millisecond: number; // 0..999
}

export type DeltaTStatus =
  | "historical_measured_fit"
  | "predicted_near_term"
  | "predicted_long_term"
  | "extrapolated_outside_range";

export interface TerrestrialTimeResult {
  date: Date;
  jdUtc: number;
  decimalYear: number;
  deltaTSeconds: number;
  deltaTStatus: DeltaTStatus;
  /** Estimated 1-sigma uncertainty of Delta-T in seconds. */
  deltaTUncertaintySeconds: number;
  jdTt: number;
  /** Terrestrial Time days since J2000.0 (JD 2451545.0 TT). */
  ttDaysSinceJ2000: number;
  /** Julian centuries of TT since J2000.0. */
  julianCenturiesT: number;
  /** Julian millennia of TT since J2000.0 (T / 10). */
  julianMillenniaTau: number;
}

export function isGregorianLeapYear(year: number): boolean {
  if (!Number.isInteger(year)) {
    throw new RangeError(`Year must be an integer, received ${year}`);
  }
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInGregorianMonth(year: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Month must be 1..12, received ${month}`);
  }
  if (month === 2) return isGregorianLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

/**
 * Converts a proleptic Gregorian UTC date/time to Julian Day (JD).
 * Valid for both negative and positive Julian Days.
 */
export function gregorianToJulianDay(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0
): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new RangeError("Year, month, and day must be integers.");
  }
  const maxDay = daysInGregorianMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new RangeError(`Day ${day} out of range 1..${maxDay} for ${year}-${month}`);
  }

  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }

  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const dayFraction =
    (hour + (minute + (second + millisecond / 1000) / 60) / 60) / 24;

  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    dayFraction +
    b -
    1524.5
  );
}

/**
 * Converts a Julian Day (JD) to proleptic Gregorian UTC calendar components.
 * Supports negative and positive Julian Days.
 */
export function julianDayToGregorian(jd: number): GregorianDateTime {
  if (!Number.isFinite(jd)) {
    throw new RangeError(`Julian Day must be finite, received ${jd}`);
  }

  let shifted = jd + 0.5;
  let z = Math.floor(shifted);
  let f = shifted - z;
  let totalMs = Math.round(f * MS_PER_DAY);
  if (totalMs >= MS_PER_DAY) {
    totalMs -= MS_PER_DAY;
    z += 1;
  }

  // Proleptic Gregorian adjustment
  const alpha = Math.floor((z - 1867216.25) / 36524.25);
  const a = z + 1 + alpha - Math.floor(alpha / 4);

  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);

  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;

  let remMs = totalMs;

  const hour = Math.floor(remMs / 3_600_000);
  remMs -= hour * 3_600_000;
  const minute = Math.floor(remMs / 60_000);
  remMs -= minute * 60_000;
  const second = Math.floor(remMs / 1000);
  const millisecond = remMs - second * 1000;

  return { year, month, day, hour, minute, second, millisecond };
}

export function dateToJulianDayUtc(date: Date): number {
  const ms = date.getTime();
  if (!Number.isFinite(ms)) {
    throw new RangeError("Invalid Date passed to dateToJulianDayUtc");
  }
  return UNIX_EPOCH_JD + ms / MS_PER_DAY;
}

export function julianDayUtcToDate(jdUtc: number): Date {
  if (!Number.isFinite(jdUtc)) {
    throw new RangeError(`Invalid Julian Day: ${jdUtc}`);
  }
  return new Date(Math.round((jdUtc - UNIX_EPOCH_JD) * MS_PER_DAY));
}

/**
 * Computes Delta-T = TT - UT1 (in seconds) using NASA GSFC
 * Espenak & Meeus (NASA/TP-2006-214141) polynomial expressions.
 * Primary validated range: 1900..2100 CE.
 */
export function computeDeltaTSeconds(decimalYear: number): number {
  const y = decimalYear;

  if (y >= 2050 && y <= 2150) {
    return -20 + 32 * Math.pow((y - 1820) / 100, 2) - 0.5628 * (2150 - y);
  }
  if (y >= 2005 && y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (y >= 1986 && y < 2005) {
    const t = y - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t * t +
      0.0017275 * Math.pow(t, 3) +
      0.000651814 * Math.pow(t, 4) +
      0.00002373599 * Math.pow(t, 5)
    );
  }
  if (y >= 1961 && y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - Math.pow(t, 3) / 718;
  }
  if (y >= 1941 && y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - (t * t) / 233 + Math.pow(t, 3) / 2547;
  }
  if (y >= 1920 && y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * Math.pow(t, 3);
  }
  if (y >= 1900 && y < 1920) {
    const t = y - 1900;
    return (
      -2.79 +
      1.494119 * t -
      0.0598939 * t * t +
      0.0061966 * Math.pow(t, 3) -
      0.000197 * Math.pow(t, 4)
    );
  }

  // Fallback outside 1900..2150 using long-term parabolic NASA fit
  const u = (y - 1820) / 100;
  return -20 + 32 * u * u;
}

/**
 * Classifies Delta-T provenance and uncertainty for a given decimal year.
 */
export function getDeltaTMetadata(decimalYear: number): {
  status: DeltaTStatus;
  uncertaintySeconds: number;
} {
  // NASA/TP-2006-214141 covers measured historical Delta-T through ~2005/2006
  if (decimalYear >= 1900 && decimalYear <= 2006) {
    return { status: "historical_measured_fit", uncertaintySeconds: 1.5 };
  }
  if (decimalYear > 2006 && decimalYear <= 2050) {
    const dtYears = decimalYear - 2006;
    return {
      status: "predicted_near_term",
      uncertaintySeconds: Math.round(2 + dtYears * 0.9),
    };
  }
  if (decimalYear > 2050 && decimalYear < 2101) {
    const dtYears = decimalYear - 2026;
    return {
      status: "predicted_long_term",
      uncertaintySeconds: Math.round(15 + dtYears * 1.8),
    };
  }
  return { status: "extrapolated_outside_range", uncertaintySeconds: 300 };
}

/**
 * Converts a UTC Date to Terrestrial Time (TT) coordinates and Julian centuries
 * / millennia from J2000.0.
 */
export function utcToTerrestrialTime(date: Date): TerrestrialTimeResult {
  const jdUtc = dateToJulianDayUtc(date);
  const g = julianDayToGregorian(jdUtc);
  const decimalYear = g.year + (g.month - 0.5) / 12;
  const deltaTSeconds = computeDeltaTSeconds(decimalYear);
  const { status: deltaTStatus, uncertaintySeconds: deltaTUncertaintySeconds } =
    getDeltaTMetadata(decimalYear);
  const jdTt = jdUtc + deltaTSeconds / SECONDS_PER_DAY;
  const ttDaysSinceJ2000 = jdTt - J2000_JD;
  const julianCenturiesT = ttDaysSinceJ2000 / DAYS_PER_JULIAN_CENTURY;
  const julianMillenniaTau = julianCenturiesT / 10;

  return {
    date,
    jdUtc,
    decimalYear,
    deltaTSeconds,
    deltaTStatus,
    deltaTUncertaintySeconds,
    jdTt,
    ttDaysSinceJ2000,
    julianCenturiesT,
    julianMillenniaTau,
  };
}
