import { beforeEach, describe, expect, it } from "vitest";
import {
  buildAstronomicalMonthCacheKey,
  evaluateControlledCalendarMonth,
  getSmaranMonthCacheSize,
  invalidateSmaranMonthCache,
  resolveCalendarEngineMode,
} from "../../src/lib/calendar/controlled-integration";
import { generateMonthCalendar } from "../../src/lib/calendar/vaishnava-calendar";
import {
  mapPayloadToAstronomicalCalendarDay,
  safeComputePanchangForDay,
} from "../../src/lib/smaran-astronomy/smaran-calendar-adapter";

const HYDERABAD = {
  latitude: 17.385,
  longitude: 78.4867,
  elevationMeters: 505,
  timezone: "Asia/Kolkata",
} as const;

const CHENNAI = {
  latitude: 13.0827,
  longitude: 80.2707,
  elevationMeters: 6,
  timezone: "Asia/Kolkata",
} as const;

const VRINDAVAN = {
  latitude: 27.565,
  longitude: 77.6593,
  elevationMeters: 170,
  timezone: "Asia/Kolkata",
} as const;

const NEW_YORK = {
  latitude: 40.7128,
  longitude: -74.006,
  elevationMeters: 10,
  timezone: "America/New_York",
} as const;

describe("SMARAN — Controlled Calendar Integration (Gate 1)", () => {
  beforeEach(() => {
    invalidateSmaranMonthCache();
  });

  it("preserves legacy production Calendar by default and supports config rollback", () => {
    const prevEnv = process.env.SMARAN_CALENDAR_ENGINE_MODE;
    try {
      delete process.env.SMARAN_CALENDAR_ENGINE_MODE;
      expect(resolveCalendarEngineMode()).toBe("legacy");

      const legacyDirect = generateMonthCalendar(2026, 3, "2026-03-03");
      const evalLegacy = evaluateControlledCalendarMonth({
        year: 2026,
        month: 3,
        todayStr: "2026-03-03",
        observer: VRINDAVAN,
        regionalCalendarSystem: "purnimanta",
        religiousTradition: "gaudiya_vaishnava",
      });

      expect(evalLegacy.mode).toBe("legacy");
      expect(evalLegacy.shadowDays).toBeNull();
      expect(evalLegacy.discrepancies).toEqual([]);
      expect(evalLegacy.production).toEqual(legacyDirect);

      // Enable via env, then roll back via env
      process.env.SMARAN_CALENDAR_ENGINE_MODE = "smaran_shadow";
      expect(resolveCalendarEngineMode()).toBe("smaran_shadow");

      process.env.SMARAN_CALENDAR_ENGINE_MODE = "legacy";
      expect(resolveCalendarEngineMode()).toBe("legacy");
    } finally {
      if (prevEnv === undefined) {
        delete process.env.SMARAN_CALENDAR_ENGINE_MODE;
      } else {
        process.env.SMARAN_CALENDAR_ENGINE_MODE = prevEnv;
      }
    }
  });

  it("evaluates shadow mode without mutating production output, keeping Panchang separate from festivals", () => {
    const legacyDirect = generateMonthCalendar(2026, 3, "2026-03-03");
    const evalShadow = evaluateControlledCalendarMonth({
      year: 2026,
      month: 3,
      todayStr: "2026-03-03",
      observer: VRINDAVAN,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "gaudiya_vaishnava",
      mode: "smaran_shadow",
    });

    // Production output remains 100% identical to legacy
    expect(evalShadow.production).toEqual(legacyDirect);
    expect(evalShadow.shadowDays).not.toBeNull();
    expect(evalShadow.shadowDays!.length).toBe(legacyDirect.days.length);
    expect(evalShadow.religiousTradition).toBe("gaudiya_vaishnava");
    // Shadow astronomical days must NOT contain festival/observance rules
    for (const d of evalShadow.shadowDays!) {
      expect(d.festivals).toEqual([]);
      expect(d.fastingType).toBe("none");
    }
    // Discrepancies vs synthetic legacy engine are recorded cleanly
    expect(evalShadow.discrepancies.length).toBeGreaterThan(0);
  });

  it("measures cold vs warm month cache performance and enforces strict cache key isolation", () => {
    const cold = evaluateControlledCalendarMonth({
      year: 2026,
      month: 5,
      todayStr: "2026-05-25",
      observer: HYDERABAD,
      regionalCalendarSystem: "amanta",
      religiousTradition: "vaishnava_general",
      mode: "smaran_shadow",
    });
    expect(cold.cacheHit).toBe(false);
    expect(getSmaranMonthCacheSize()).toBe(1);

    const warm = evaluateControlledCalendarMonth({
      year: 2026,
      month: 5,
      todayStr: "2026-05-26",
      observer: HYDERABAD,
      regionalCalendarSystem: "amanta",
      // Different religiousTradition MUST reuse astronomical cache while echoing new tradition
      religiousTradition: "iskcon",
      mode: "smaran_shadow",
    });
    expect(warm.cacheHit).toBe(true);
    expect(warm.religiousTradition).toBe("iskcon");
    expect(warm.shadowDays!.find((d) => d.date === "2026-05-26")?.isToday).toBe(true);
    expect(warm.shadowDays!.find((d) => d.date === "2026-05-25")?.isToday).toBe(false);

    console.info("[Gate 1 Month Cache Profile: May 2026]", {
      coldMs: cold.computeTimeMs,
      warmMs: warm.computeTimeMs,
    });

    // Chennai (different coords/elev) MUST NOT reuse Hyderabad cache
    const chennai = evaluateControlledCalendarMonth({
      year: 2026,
      month: 5,
      todayStr: "2026-05-25",
      observer: CHENNAI,
      regionalCalendarSystem: "amanta",
      religiousTradition: "vaishnava_general",
      mode: "smaran_shadow",
    });
    expect(chennai.cacheHit).toBe(false);
    expect(getSmaranMonthCacheSize()).toBe(2);

    // Different regionalCalendarSystem MUST NOT reuse cache
    const hyderabadPurnimanta = evaluateControlledCalendarMonth({
      year: 2026,
      month: 5,
      todayStr: "2026-05-25",
      observer: HYDERABAD,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "vaishnava_general",
      mode: "smaran_shadow",
    });
    expect(hyderabadPurnimanta.cacheHit).toBe(false);
    expect(getSmaranMonthCacheSize()).toBe(3);

    // Cache keys never include religiousTradition
    const key = buildAstronomicalMonthCacheKey({
      year: 2026,
      month: 5,
      observer: { ...HYDERABAD },
      regionalCalendarSystem: "amanta",
    });
    expect(key).not.toContain("iskcon");
    expect(key).not.toContain("vaishnava");
  }, 120_000);

  it("captures Hyderabad vs Chennai sunrise differences, Vrindavan dates, DST transitions, and leap boundaries", () => {
    const hyd = safeComputePanchangForDay({
      dateStr: "2026-01-14",
      observer: HYDERABAD,
      regionalCalendarSystem: "amanta",
      religiousTradition: "smarta",
    });
    const che = safeComputePanchangForDay({
      dateStr: "2026-01-14",
      observer: CHENNAI,
      regionalCalendarSystem: "tamil_solar",
      religiousTradition: "smarta",
    });
    expect(hyd.ok).toBe(true);
    expect(che.ok).toBe(true);
    if (hyd.ok && che.ok) {
      expect(hyd.payload.panchangDay.sunriseUtc!.getTime()).not.toBe(
        che.payload.panchangDay.sunriseUtc!.getTime()
      );
      const cheDay = mapPayloadToAstronomicalCalendarDay(che.payload, {
        dayOfMonth: 14,
        dayOfWeek: 3,
        isCurrentMonth: true,
        isToday: false,
      });
      expect(cheDay.vedicMonth).toContain("Thai");
    }

    // Vrindavan reference date (Gaura Purnima 2026-03-03 -> Shukla Purnima = 15)
    const vrin = safeComputePanchangForDay({
      dateStr: "2026-03-03",
      observer: VRINDAVAN,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "gaudiya_vaishnava",
    });
    expect(vrin.ok).toBe(true);
    if (vrin.ok) {
      expect(vrin.payload.panchangDay.tithiAtSunrise.tithiNumber).toBe(15);
      expect(vrin.payload.panchangDay.tithiAtSunrise.paksha).toBe("shukla");
    }

    // DST spring-forward in New York (2026-03-08) & leap day (2024-02-29)
    const nyDst = safeComputePanchangForDay({
      dateStr: "2026-03-08",
      observer: NEW_YORK,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "iskcon",
    });
    expect(nyDst.ok).toBe(true);
    if (nyDst.ok) {
      expect(nyDst.payload.religiousTradition).toBe("iskcon");
      expect(nyDst.payload.panchangDay.sunriseLocal).toMatch(/^2026-03-08/);
    }

    const leapFeb = evaluateControlledCalendarMonth({
      year: 2024,
      month: 2,
      todayStr: "2024-02-29",
      observer: VRINDAVAN,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "gaudiya_vaishnava",
      mode: "smaran_shadow",
    });
    expect(leapFeb.shadowDays!.some((d) => d.date === "2024-02-29")).toBe(true);
  });

  it("returns explicit unsupported_date and invalid_input states without fabricating values", () => {
    const pre1900 = safeComputePanchangForDay(
      {
        dateStr: "1850-06-15",
        observer: VRINDAVAN,
        regionalCalendarSystem: "purnimanta",
        religiousTradition: "gaudiya_vaishnava",
      },
      { rejectOutsideSupportedRange: true }
    );
    expect(pre1900.ok).toBe(false);
    if (!pre1900.ok) {
      expect(pre1900.errorKind).toBe("unsupported_date");
    }

    const badDate = safeComputePanchangForDay({
      dateStr: "2026-02-30",
      observer: VRINDAVAN,
      regionalCalendarSystem: "amanta",
      religiousTradition: "generic_panchang",
    });
    expect(badDate.ok).toBe(false);
    if (!badDate.ok) {
      expect(badDate.errorKind).toBe("invalid_input");
    }

    const badTz = safeComputePanchangForDay({
      dateStr: "2026-03-03",
      observer: { latitude: 27.565, longitude: 77.6593, timezone: "Invalid/Zone" },
      regionalCalendarSystem: "amanta",
      religiousTradition: "generic_panchang",
    });
    expect(badTz.ok).toBe(false);
    if (!badTz.ok) {
      expect(badTz.errorKind).toBe("invalid_input");
    }
  });
});
