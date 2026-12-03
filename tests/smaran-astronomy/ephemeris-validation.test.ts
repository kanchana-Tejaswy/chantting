import { describe, expect, it } from "vitest";
import {
  computeDeltaTSeconds,
  dateToJulianDayUtc,
  gregorianToJulianDay,
  isGregorianLeapYear,
  J2000_JD,
  julianDayToGregorian,
  julianDayUtcToDate,
  SECONDS_PER_DAY,
  utcToTerrestrialTime,
} from "@/lib/smaran-astronomy/time-scales";
import { computeNutation } from "@/lib/smaran-astronomy/nutation";
import {
  computeSolarPosition,
  computeSolarPositionAtTt,
} from "@/lib/smaran-astronomy/solar-theory";
import {
  computeLunarPosition,
  computeLunarPositionAtTt,
} from "@/lib/smaran-astronomy/lunar-theory";
import { JPL_HORIZONS_FIXTURES } from "./fixtures/jpl-horizons-fixtures";

function signedAngleDiffArcsec(actualDeg: number, refDeg: number): number {
  let diff = ((actualDeg - refDeg) % 360 + 360) % 360;
  if (diff >= 180) diff -= 360;
  return diff * 3600;
}

function summarizeErrors(
  errors: { label: string; isoUtc: string; absArcsec: number }[]
) {
  const sorted = [...errors].sort((a, b) => a.absArcsec - b.absArcsec);
  const sum = sorted.reduce((acc, e) => acc + e.absArcsec, 0);
  const mean = sum / sorted.length;
  const p50 = sorted[Math.floor(sorted.length * 0.5)]!;
  const p90 = sorted[Math.floor(sorted.length * 0.9)]!;
  const worst = sorted[sorted.length - 1]!;
  return { count: sorted.length, mean, p50, p90, worst };
}

/**
 * Computes the TT offset (seconds) used by JPL Horizons for post-1972 UTC dates
 * when future leap seconds are unknown (frozen at 37s TAI-UTC => 69.184s TT-UTC).
 */
function getJplHorizonsTtForFixture(isoUtc: string, jdUtc: number): number {
  const year = new Date(isoUtc).getUTCFullYear();
  if (year >= 2017) {
    return jdUtc + 69.184 / SECONDS_PER_DAY;
  }
  const { deltaTSeconds } = utcToTerrestrialTime(new Date(isoUtc));
  return jdUtc + deltaTSeconds / SECONDS_PER_DAY;
}

describe("SMARAN — Astronomical Engine Validation Correction Gate", () => {
  it("converts Gregorian <-> Julian Day accurately including midnight rounding & Delta-T provenance", () => {
    expect(gregorianToJulianDay(2000, 1, 1, 12, 0, 0)).toBe(J2000_JD);
    expect(julianDayToGregorian(J2000_JD)).toEqual({
      year: 2000,
      month: 1,
      day: 1,
      hour: 12,
      minute: 0,
      second: 0,
      millisecond: 0,
    });

    // Near-midnight JD rounding edge case (2026-06-15T23:59:59.9999Z -> 2026-06-16T00:00:00Z)
    const almostMidnight = gregorianToJulianDay(2026, 6, 15, 23, 59, 59, 999) + 0.0009 / 86400;
    const rounded = julianDayToGregorian(almostMidnight);
    expect(rounded.day).toBe(16);
    expect(rounded.hour).toBe(0);

    // Negative Julian Day round-trip (-5000-06-15T06:30:00Z)
    const negJd = gregorianToJulianDay(-5000, 6, 15, 6, 30, 0);
    expect(negJd).toBeLessThan(0);
    expect(julianDayToGregorian(negJd)).toEqual({
      year: -5000,
      month: 6,
      day: 15,
      hour: 6,
      minute: 30,
      second: 0,
      millisecond: 0,
    });

    expect(isGregorianLeapYear(2000)).toBe(true);
    expect(isGregorianLeapYear(2024)).toBe(true);
    expect(isGregorianLeapYear(2100)).toBe(false);
    expect(() => gregorianToJulianDay(2100, 2, 29)).toThrow();

    const d = new Date("2026-06-24T12:42:41.000Z");
    expect(julianDayUtcToDate(dateToJulianDayUtc(d)).toISOString()).toBe(d.toISOString());

    // Delta-T provenance & uncertainty classification
    const ttHist = utcToTerrestrialTime(new Date("1985-07-22T03:17:00Z"));
    expect(ttHist.deltaTStatus).toBe("historical_measured_fit");
    expect(ttHist.deltaTUncertaintySeconds).toBeLessThanOrEqual(2);

    const ttNear = utcToTerrestrialTime(new Date("2026-01-14T09:42:45Z"));
    expect(ttNear.deltaTStatus).toBe("predicted_near_term");

    const ttLong = utcToTerrestrialTime(new Date("2100-12-01T15:45:00Z"));
    expect(ttLong.deltaTStatus).toBe("predicted_long_term");
    expect(ttLong.deltaTUncertaintySeconds).toBeGreaterThan(100);
    expect(computeDeltaTSeconds(1900)).toBeCloseTo(-2.79, 1);
  });

  it("computes IAU 1980 nutation and obliquity in consistent units and frame", () => {
    const n2000 = computeNutation(new Date("2000-01-01T12:00:00Z"));
    expect(n2000.frame).toBe("iau_1980_true_equinox_of_date");
    expect(n2000.dpsiArcsec).toBeCloseTo(-13.9, 0);
    expect(n2000.meanObliquityDeg).toBeCloseTo(23.439291, 5);
    expect(n2000.trueObliquityDeg).toBeCloseTo(
      n2000.meanObliquityDeg + n2000.depsDeg,
      10
    );
  });

  it("validates pure Solar orbital/frame accuracy (TT-matched) across all 45 JPL DE441 fixtures (1900–2100)", () => {
    const pureErrors = JPL_HORIZONS_FIXTURES.map((fx) => {
      const jdTt = getJplHorizonsTtForFixture(fx.isoUtc, fx.jdUtc);
      const sun = computeSolarPositionAtTt(jdTt, new Date(fx.isoUtc));
      return {
        label: fx.label,
        isoUtc: fx.isoUtc,
        absArcsec: Math.abs(signedAngleDiffArcsec(sun.apparentLongitudeDeg, fx.sunLonDeg)),
      };
    });

    const stats = summarizeErrors(pureErrors);
    console.log("[Solar Pure Orbital (TT-matched, 1900..2100, 45 pts)]", {
      count: stats.count,
      meanArcsec: Number(stats.mean.toFixed(3)),
      medianArcsec: Number(stats.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(stats.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(stats.worst.absArcsec.toFixed(3)),
      worstCase: `${stats.worst.label} (${stats.worst.isoUtc})`,
    });

    expect(stats.worst.absArcsec).toBeLessThanOrEqual(2.0);
  });

  it("validates pure Lunar orbital/frame accuracy (TT-matched) across all 45 JPL DE441 fixtures (1900–2100)", () => {
    const pureErrors = JPL_HORIZONS_FIXTURES.map((fx) => {
      const jdTt = getJplHorizonsTtForFixture(fx.isoUtc, fx.jdUtc);
      const moon = computeLunarPositionAtTt(jdTt, new Date(fx.isoUtc));
      return {
        label: fx.label,
        isoUtc: fx.isoUtc,
        absArcsec: Math.abs(signedAngleDiffArcsec(moon.apparentLongitudeDeg, fx.moonLonDeg)),
      };
    });

    const stats = summarizeErrors(pureErrors);
    console.log("[Lunar Pure Orbital (TT-matched, 1900..2100, 45 pts)]", {
      count: stats.count,
      meanArcsec: Number(stats.mean.toFixed(3)),
      medianArcsec: Number(stats.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(stats.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(stats.worst.absArcsec.toFixed(3)),
      worstCase: `${stats.worst.label} (${stats.worst.isoUtc})`,
    });

    expect(stats.worst.absArcsec).toBeLessThanOrEqual(15.0);
  });

  it("reports end-to-end UT-referenced Solar & Lunar accuracy separately for 1900–2050 vs 2051–2100", () => {
    const solarErrors = JPL_HORIZONS_FIXTURES.map((fx) => {
      const sun = computeSolarPosition(new Date(fx.isoUtc));
      return {
        label: fx.label,
        isoUtc: fx.isoUtc,
        year: new Date(fx.isoUtc).getUTCFullYear(),
        absArcsec: Math.abs(signedAngleDiffArcsec(sun.apparentLongitudeDeg, fx.sunLonDeg)),
      };
    });

    const lunarErrors = JPL_HORIZONS_FIXTURES.map((fx) => {
      const moon = computeLunarPosition(new Date(fx.isoUtc));
      return {
        label: fx.label,
        isoUtc: fx.isoUtc,
        year: new Date(fx.isoUtc).getUTCFullYear(),
        absArcsec: Math.abs(signedAngleDiffArcsec(moon.apparentLongitudeDeg, fx.moonLonDeg)),
      };
    });

    const sun1900_2050 = summarizeErrors(solarErrors.filter((e) => e.year <= 2050));
    const sun2051_2100 = summarizeErrors(solarErrors.filter((e) => e.year > 2050));
    const moon1900_2050 = summarizeErrors(lunarErrors.filter((e) => e.year <= 2050));
    const moon2051_2100 = summarizeErrors(lunarErrors.filter((e) => e.year > 2050));

    console.log("[Solar UT-referenced 1900..2050]", {
      count: sun1900_2050.count,
      meanArcsec: Number(sun1900_2050.mean.toFixed(3)),
      medianArcsec: Number(sun1900_2050.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(sun1900_2050.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(sun1900_2050.worst.absArcsec.toFixed(3)),
      worstCase: `${sun1900_2050.worst.label} (${sun1900_2050.worst.isoUtc})`,
    });
    console.log("[Solar UT-referenced 2051..2100 (includes Delta-T model diff)]", {
      count: sun2051_2100.count,
      meanArcsec: Number(sun2051_2100.mean.toFixed(3)),
      medianArcsec: Number(sun2051_2100.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(sun2051_2100.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(sun2051_2100.worst.absArcsec.toFixed(3)),
      worstCase: `${sun2051_2100.worst.label} (${sun2051_2100.worst.isoUtc})`,
    });

    console.log("[Lunar UT-referenced 1900..2050]", {
      count: moon1900_2050.count,
      meanArcsec: Number(moon1900_2050.mean.toFixed(3)),
      medianArcsec: Number(moon1900_2050.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(moon1900_2050.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(moon1900_2050.worst.absArcsec.toFixed(3)),
      worstCase: `${moon1900_2050.worst.label} (${moon1900_2050.worst.isoUtc})`,
    });
    console.log("[Lunar UT-referenced 2051..2100 (includes Delta-T model diff)]", {
      count: moon2051_2100.count,
      meanArcsec: Number(moon2051_2100.mean.toFixed(3)),
      medianArcsec: Number(moon2051_2100.p50.absArcsec.toFixed(3)),
      p90Arcsec: Number(moon2051_2100.p90.absArcsec.toFixed(3)),
      maxArcsec: Number(moon2051_2100.worst.absArcsec.toFixed(3)),
      worstCase: `${moon2051_2100.worst.label} (${moon2051_2100.worst.isoUtc})`,
    });

    // Primary 1900..2050 operational window meets ACCURACY_TARGETS.md
    expect(sun1900_2050.worst.absArcsec).toBeLessThanOrEqual(2.0);
    expect(moon1900_2050.worst.absArcsec).toBeLessThanOrEqual(15.0);
  });
});
