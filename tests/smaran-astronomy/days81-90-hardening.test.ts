import { describe, expect, it } from "vitest";
import { computeLocalPanchangDay } from "../../src/lib/smaran-astronomy/local-panchang-day";
import {
  computeLocalSunriseSunset,
  localCivilMidnightToUtc,
  validateObserver,
} from "../../src/lib/smaran-astronomy/local-sky";
import {
  dateToJulianDayUtc,
  utcToTerrestrialTime,
} from "../../src/lib/smaran-astronomy/time-scales";
import { computeVedicMonths } from "../../src/lib/smaran-astronomy/vedic-months";

const HYDERABAD = {
  latitude: 17.385,
  longitude: 78.4867,
  timezone: "Asia/Kolkata",
} as const;

describe("SMARAN — Days 81–90 Reliability, Hardening & Performance", () => {
  it("produces deterministic, byte-identical results across repeated calls and TZ changes", () => {
    const prevTz = process.env.TZ;
    try {
      process.env.TZ = "UTC";
      const run1 = JSON.stringify({
        day: computeLocalPanchangDay("2026-05-25", HYDERABAD),
        months: computeVedicMonths("2026-05-25", HYDERABAD),
      });

      process.env.TZ = "America/Los_Angeles";
      const run2 = JSON.stringify({
        day: computeLocalPanchangDay("2026-05-25", HYDERABAD),
        months: computeVedicMonths("2026-05-25", HYDERABAD),
      });

      expect(run2).toBe(run1);
    } finally {
      if (prevTz === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = prevTz;
      }
    }
  });

  it("matches sequential results under concurrent execution", async () => {
    const dates = [
      "2026-01-14",
      "2026-03-20",
      "2026-05-25",
      "2026-06-21",
      "2026-09-04",
      "2026-12-21",
    ];
    const observers = [
      HYDERABAD,
      { latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
      { latitude: 51.5074, longitude: -0.1278, timezone: "Europe/London" },
    ];

    const sequential = dates.flatMap((d) =>
      observers.map((obs) => JSON.stringify(computeLocalPanchangDay(d, obs)))
    );

    const concurrent = await Promise.all(
      dates.flatMap((d) =>
        observers.map((obs) =>
          Promise.resolve().then(() => JSON.stringify(computeLocalPanchangDay(d, obs)))
        )
      )
    );

    expect(concurrent).toEqual(sequential);
  });

  it("profiles a 90-day range workload (sunrise/sunset + daily panchang)", () => {
    const startMs = Date.UTC(2026, 0, 1);
    const days = 90;

    const t0 = performance.now();
    for (let i = 0; i < days; i++) {
      const dt = new Date(startMs + i * 86400_000);
      const dateStr = dt.toISOString().slice(0, 10);
      const day = computeLocalPanchangDay(dateStr, HYDERABAD);
      expect(day.tithiAtSunrise.index1to30).toBeGreaterThanOrEqual(1);
    }
    const elapsedMs = performance.now() - t0;

    console.info("[Days 81-90 Workload Profile: 90 daily Panchangs]", {
      days,
      totalMs: Number(elapsedMs.toFixed(1)),
      avgMsPerDay: Number((elapsedMs / days).toFixed(2)),
    });

    // Guard against accidental quadratic regressions (> 30s for 90 days)
    expect(elapsedMs).toBeLessThan(30_000);
  }, 60_000);

  it("rejects invalid calendar dates, coordinates, timezones, and NaN Dates cleanly", () => {
    expect(() => localCivilMidnightToUtc("2026-02-30", "Asia/Kolkata")).toThrow(RangeError);
    expect(() => localCivilMidnightToUtc("2026-13-01", "UTC")).toThrow(RangeError);
    expect(() => localCivilMidnightToUtc("not-a-date", "UTC")).toThrow(RangeError);
    expect(() => dateToJulianDayUtc(new Date(Number.NaN))).toThrow(RangeError);
    expect(() => validateObserver({ latitude: -91, longitude: 0, timezone: "UTC" })).toThrow(
      RangeError
    );
    expect(() => validateObserver({ latitude: 0, longitude: 181, timezone: "UTC" })).toThrow(
      RangeError
    );
    expect(() =>
      validateObserver({ latitude: 0, longitude: 0, elevationMeters: 15000, timezone: "UTC" })
    ).toThrow(RangeError);
    expect(() => validateObserver({ latitude: 0, longitude: 0, timezone: "" })).toThrow(RangeError);
    expect(() =>
      validateObserver({ latitude: 0, longitude: 0, timezone: "Mars/Olympus" })
    ).toThrow(RangeError);
  });

  it("flags model validity boundaries and handles polar missing sunrise without fabricating", () => {
    const pre1900 = utcToTerrestrialTime(new Date("1850-06-15T12:00:00Z"));
    expect(pre1900.deltaTStatus).toBe("extrapolated_outside_range");
    expect(pre1900.deltaTUncertaintySeconds).toBe(300);

    const inRange = utcToTerrestrialTime(new Date("2026-06-15T12:00:00Z"));
    expect(inRange.deltaTStatus).toBe("predicted_near_term");

    const post2100 = utcToTerrestrialTime(new Date("2150-06-15T12:00:00Z"));
    expect(post2100.deltaTStatus).toBe("extrapolated_outside_range");

    const polarNight = computeLocalSunriseSunset("2026-12-21", {
      latitude: 78.2232,
      longitude: 15.6267,
      timezone: "Arctic/Longyearbyen",
    });
    expect(polarNight.daylightStatus).toBe("polar_night");
    expect(polarNight.sunrise).toBeNull();
    expect(polarNight.sunset).toBeNull();
  });
});
