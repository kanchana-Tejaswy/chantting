import { describe, expect, it } from "vitest";
import {
  computeLocalSunriseSunset,
  computeSiderealTime,
  formatLocalDateInTimezone,
  localCivilMidnightToUtc,
} from "@/lib/smaran-astronomy/local-sky";
import {
  computeLahiriAyanamsa,
  LAHIRI_J2000_APPARENT_ARCSEC,
  tropicalToSiderealLongitude,
} from "@/lib/smaran-astronomy/lahiri-ayanamsa";
import { computeSolarPosition } from "@/lib/smaran-astronomy/solar-theory";
import { USNO_SUNRISE_FIXTURES } from "./fixtures/usno-sunrise-fixtures";

function parseUsnoLocalToUtc(dateStr: string, hhmm: string, tzOffsetHours: number): Date {
  const [hh, mm] = hhmm.split(":").map(Number);
  const [y, m, d] = dateStr.split("-").map(Number);
  const localAsUtcMs = Date.UTC(y!, m! - 1, d!, hh!, mm!, 0);
  return new Date(localAsUtcMs - tzOffsetHours * 3600 * 1000);
}

function fmtLocalHm(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

describe("SMARAN — Days 36–50: Local Sky & Lahiri Ayanamsa", () => {
  it("validates iterative sunrise & sunset against 25 USNO fixtures across 5 cities and all seasons", () => {
    const riseErrors: { city: string; date: string; ref: string; actual: string; absSec: number }[] = [];
    const setErrors: { city: string; date: string; ref: string; actual: string; absSec: number }[] = [];

    for (const fx of USNO_SUNRISE_FIXTURES) {
      const res = computeLocalSunriseSunset(fx.date, {
        latitude: fx.latitude,
        longitude: fx.longitude,
        elevationMeters: 0,
        timezone: fx.timezone,
      });

      expect(res.daylightStatus, `${fx.cityName} ${fx.date}`).toBe("normal");
      expect(res.sunrise).not.toBeNull();
      expect(res.sunset).not.toBeNull();
      expect(formatLocalDateInTimezone(res.sunrise!, fx.timezone)).toBe(fx.date);
      expect(formatLocalDateInTimezone(res.sunset!, fx.timezone)).toBe(fx.date);

      const usnoRiseUtc = parseUsnoLocalToUtc(fx.date, fx.usnoRiseLocal!, fx.tzOffsetHours);
      const usnoSetUtc = parseUsnoLocalToUtc(fx.date, fx.usnoSetLocal!, fx.tzOffsetHours);

      const riseAbsSec = Math.abs(res.sunrise!.getTime() - usnoRiseUtc.getTime()) / 1000;
      const setAbsSec = Math.abs(res.sunset!.getTime() - usnoSetUtc.getTime()) / 1000;

      riseErrors.push({
        city: fx.cityName,
        date: fx.date,
        ref: fx.usnoRiseLocal!,
        actual: fmtLocalHm(res.sunrise!, fx.timezone),
        absSec: riseAbsSec,
      });
      setErrors.push({
        city: fx.cityName,
        date: fx.date,
        ref: fx.usnoSetLocal!,
        actual: fmtLocalHm(res.sunset!, fx.timezone),
        absSec: setAbsSec,
      });

      // USNO publishes rounded-to-minute local times -> max diff <= 75 seconds
      expect(riseAbsSec, `${fx.cityName} ${fx.date} sunrise`).toBeLessThanOrEqual(75);
      expect(setAbsSec, `${fx.cityName} ${fx.date} sunset`).toBeLessThanOrEqual(75);
    }

    const summarize = (arr: typeof riseErrors) => {
      const sorted = [...arr].sort((a, b) => a.absSec - b.absSec);
      const meanSec = arr.reduce((s, e) => s + e.absSec, 0) / arr.length;
      const worst = sorted[sorted.length - 1]!;
      return {
        count: arr.length,
        meanSec: Number(meanSec.toFixed(1)),
        maxSec: Number(worst.absSec.toFixed(1)),
        worstCase: `${worst.city} ${worst.date} (SMARAN=${worst.actual}, USNO=${worst.ref})`,
      };
    };

    console.log("[SMARAN Sunrise vs USNO (25 pts)]", summarize(riseErrors));
    console.log("[SMARAN Sunset vs USNO (25 pts)]", summarize(setErrors));
  });

  it("handles equatorial locations, polar day, polar night, leap years, and DST boundaries", () => {
    // Equatorial location (Quito/Atlantic 0, 0)
    const eqEq = computeLocalSunriseSunset("2026-03-20", {
      latitude: 0,
      longitude: 0,
      timezone: "UTC",
    });
    expect(eqEq.daylightStatus).toBe("normal");
    expect(eqEq.sunrise).not.toBeNull();
    expect(eqEq.sunset).not.toBeNull();

    // High latitude: Tromso, Norway (69.6492 N, 18.9553 E) -> Polar Day & Polar Night
    const tromsoSummer = computeLocalSunriseSunset("2026-06-21", {
      latitude: 69.6492,
      longitude: 18.9553,
      timezone: "Europe/Oslo",
    });
    expect(tromsoSummer.daylightStatus).toBe("polar_day");
    expect(tromsoSummer.sunrise).toBeNull();
    expect(tromsoSummer.sunset).toBeNull();

    const tromsoWinter = computeLocalSunriseSunset("2026-12-21", {
      latitude: 69.6492,
      longitude: 18.9553,
      timezone: "Europe/Oslo",
    });
    expect(tromsoWinter.daylightStatus).toBe("polar_night");
    expect(tromsoWinter.sunrise).toBeNull();
    expect(tromsoWinter.sunset).toBeNull();

    // Leap year date (2024-02-29) & local midnight / DST transitions
    const leapHyd = computeLocalSunriseSunset("2024-02-29", {
      latitude: 17.385,
      longitude: 78.4867,
      timezone: "Asia/Kolkata",
    });
    expect(leapHyd.daylightStatus).toBe("normal");
    expect(formatLocalDateInTimezone(leapHyd.sunrise!, "Asia/Kolkata")).toBe("2024-02-29");

    // DST spring-forward in New York (2026-03-08) & London (2026-03-29)
    const nycDst = computeLocalSunriseSunset("2026-03-08", {
      latitude: 40.7128,
      longitude: -74.006,
      timezone: "America/New_York",
    });
    expect(formatLocalDateInTimezone(nycDst.sunrise!, "America/New_York")).toBe("2026-03-08");
    expect(localCivilMidnightToUtc("2026-03-08", "America/New_York").toISOString()).toBe(
      "2026-03-08T05:00:00.000Z"
    );

    const lonDst = computeLocalSunriseSunset("2026-03-29", {
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: "Europe/London",
    });
    expect(formatLocalDateInTimezone(lonDst.sunrise!, "Europe/London")).toBe("2026-03-29");

    // Sidereal time consistency
    const stHyd = computeSiderealTime(new Date("2026-06-21T00:00:00Z"), 78.4867);
    expect(stHyd.lstDeg).toBeCloseTo((stHyd.gastDeg + 78.4867) % 360, 8);
  });

  it("validates time-dependent Lahiri Ayanamsa against IAE / Calendar Reform Committee benchmarks", () => {
    // 1. Official J2000.0 IAE apparent Chitra Paksha epoch: 23°51'25.5324"
    const a2000 = computeLahiriAyanamsa(new Date("2000-01-01T12:00:00Z"));
    const ref2000Deg = LAHIRI_J2000_APPARENT_ARCSEC / 3600;
    const err2000Arcsec = Math.abs(a2000.trueAyanamsaDeg - ref2000Deg) * 3600;
    expect(err2000Arcsec).toBeLessThan(0.05);

    // 2. Historical 1956-03-21 vernal equinox: Indian Calendar Reform Committee defined 23°15'00" (mean)
    //    ~ 23.2500 deg; true Ayanamsa includes dpsi
    const a1956 = computeLahiriAyanamsa(new Date("1956-03-21T15:21:00Z"));
    const ref1956Deg = 23 + 15 / 60; // 23.25 deg
    const err1956Arcsec = Math.abs(a1956.meanAyanamsaDeg - ref1956Deg) * 3600;
    // IAU 1976 backward extrapolation from J2000.0 matches CRC 1956 within ~2"
    expect(err1956Arcsec).toBeLessThan(5);

    // 3. Monotonic progression across 1900 -> 1956 -> 2000 -> 2026 -> 2050 -> 2100
    const a1900 = computeLahiriAyanamsa(new Date("1900-01-01T12:00:00Z"));
    const a2026 = computeLahiriAyanamsa(new Date("2026-01-14T09:42:45Z"));
    const a2050 = computeLahiriAyanamsa(new Date("2050-01-01T12:00:00Z"));
    const a2100 = computeLahiriAyanamsa(new Date("2100-01-01T12:00:00Z"));

    expect(a1900.withinSupportedRange).toBe(true);
    expect(a2100.withinSupportedRange).toBe(true);
    expect(a1900.meanAyanamsaDeg).toBeLessThan(a1956.meanAyanamsaDeg);
    expect(a1956.meanAyanamsaDeg).toBeLessThan(a2000.meanAyanamsaDeg);
    expect(a2000.meanAyanamsaDeg).toBeLessThan(a2026.meanAyanamsaDeg);
    expect(a2026.meanAyanamsaDeg).toBeLessThan(a2050.meanAyanamsaDeg);
    expect(a2050.meanAyanamsaDeg).toBeLessThan(a2100.meanAyanamsaDeg);

    // 4. Makara Sankranti 2026 check (sidereal Sun longitude ~ 270 deg at 2026-01-14T09:42:45Z)
    const makaraInstant = new Date("2026-01-14T09:42:45Z");
    const sun = computeSolarPosition(makaraInstant);
    const sidSun = tropicalToSiderealLongitude(
      sun.apparentLongitudeDeg,
      sun.frame,
      makaraInstant
    );
    expect(Math.abs(sidSun.siderealLongitudeDeg - 270)).toBeLessThan(0.01);

    console.log("[SMARAN Lahiri Ayanamsa Benchmarks]", {
      err2000Arcsec: Number(err2000Arcsec.toFixed(4)),
      err1956MeanArcsec: Number(err1956Arcsec.toFixed(2)),
      ayanamsa1900MeanDeg: Number(a1900.meanAyanamsaDeg.toFixed(5)),
      ayanamsa2026TrueDeg: Number(a2026.trueAyanamsaDeg.toFixed(5)),
      ayanamsa2100MeanDeg: Number(a2100.meanAyanamsaDeg.toFixed(5)),
      makara2026SiderealSunDeg: Number(sidSun.siderealLongitudeDeg.toFixed(5)),
    });
  });
});
