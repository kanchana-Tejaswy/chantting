import { beforeEach, describe, expect, it } from "vitest";
import {
  evaluateControlledCalendarMonth,
  getSmaranMonthCacheStats,
  invalidateSmaranMonthCache,
  prewarmSmaranMonthCache,
} from "../../src/lib/calendar/controlled-integration";
import { evaluateEkadashiObservance } from "../../src/lib/calendar/ekadashi-observance-engine";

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

describe("SMARAN — Gate 3: Ekadashi & Religious Observance Engine", () => {
  beforeEach(() => {
    invalidateSmaranMonthCache();
  });

  it("separates all 5 tradition profiles and rejects unsupported traditions", () => {
    const base = {
      dateStr: "2026-01-14",
      observer: VRINDAVAN,
      regionalCalendarSystem: "purnimanta" as const,
    };

    const gaudiya = evaluateEkadashiObservance({ ...base, tradition: "gaudiya_vaishnava" });
    const iskcon = evaluateEkadashiObservance({ ...base, tradition: "iskcon" });
    const vaishnava = evaluateEkadashiObservance({ ...base, tradition: "vaishnava_general" });
    const smarta = evaluateEkadashiObservance({ ...base, tradition: "smarta" });
    const generic = evaluateEkadashiObservance({ ...base, tradition: "generic_panchang" });
    const unknown = evaluateEkadashiObservance({ ...base, tradition: "unverified_sect" });

    expect(gaudiya.isAstronomicalEkadashiAtSunrise).toBe(true);
    expect(iskcon.tradition).toBe("iskcon");
    expect(vaishnava.tradition).toBe("vaishnava_general");
    expect(smarta.isEkadashiFastingDay).toBe(true);
    expect(smarta.ruleId).toBe("smarta_udaya_tithi_ekadashi");

    // Generic Panchang MUST NOT issue a religious fasting instruction
    expect(generic.isAstronomicalEkadashiAtSunrise).toBe(true);
    expect(generic.isEkadashiFastingDay).toBe(false);
    expect(generic.fastingType).toBe("none");
    expect(generic.ruleId).toBe("generic_astronomical_udaya_only");

    // Unsupported tradition
    expect(unknown.uncertaintyStatus).toBe("unsupported_tradition");
    expect(unknown.isEkadashiFastingDay).toBe(false);
  });

  it("validates 30 Ekadashi observance cases (2025–2027 × Hyderabad, Chennai, Vrindavan) + Parana windows", () => {
    const ekadashiDates = [
      "2025-01-10",
      "2025-03-10",
      "2025-06-06",
      "2025-11-01",
      "2026-01-14",
      "2026-01-29",
      "2026-02-13",
      "2026-05-27",
      "2026-12-20",
      "2027-01-18",
    ];
    const cities = [
      { name: "hyderabad", observer: HYDERABAD, sys: "amanta" as const },
      { name: "chennai", observer: CHENNAI, sys: "tamil_solar" as const },
      { name: "vrindavan", observer: VRINDAVAN, sys: "purnimanta" as const },
    ];

    let count = 0;
    for (const dateStr of ekadashiDates) {
      for (const city of cities) {
        const smarta = evaluateEkadashiObservance({
          dateStr,
          observer: city.observer,
          regionalCalendarSystem: city.sys,
          tradition: "smarta",
        });
        const gaudiya = evaluateEkadashiObservance({
          dateStr,
          observer: city.observer,
          regionalCalendarSystem: city.sys,
          tradition: "gaudiya_vaishnava",
        });

        expect(smarta.observanceDate).toBe(dateStr);
        expect(smarta.regionalCalendarSystem).toBe(city.sys);
        expect(gaudiya.calculationInputs.arunodayaUtc).not.toBeNull();

        if (gaudiya.isEkadashiFastingDay) {
          expect(gaudiya.parana.status).not.toBe("not_applicable");
          expect(gaudiya.parana.windowStartUtc).not.toBeNull();
          expect(gaudiya.parana.windowEndUtc).not.toBeNull();
        }
        count += 1;
      }
    }
    expect(count).toBe(30);
  }, 120_000);

  it("detects Dashami-viddha Vaishnava vs Smarta splits and Mahadvadashi cases across 2026", () => {
    // Targeted 3-day windows around all H1 2026 Ekadashis in Vrindavan
    const windows = [
      "2026-01-13", "2026-01-14", "2026-01-15",
      "2026-01-28", "2026-01-29", "2026-01-30",
      "2026-02-12", "2026-02-13", "2026-02-14",
      "2026-02-26", "2026-02-27", "2026-02-28",
      "2026-03-14", "2026-03-15", "2026-03-16",
      "2026-03-28", "2026-03-29", "2026-03-30",
      "2026-04-12", "2026-04-13", "2026-04-14",
      "2026-04-26", "2026-04-27", "2026-04-28",
      "2026-05-12", "2026-05-13", "2026-05-14",
      "2026-05-26", "2026-05-27", "2026-05-28",
      "2026-06-10", "2026-06-11", "2026-06-12",
      "2026-06-24", "2026-06-25", "2026-06-26",
    ];
    let viddhaShifts = 0;
    let mahadvadashis = 0;
    let smartaVaishnavaSplits = 0;

    for (const dateStr of windows) {
      const v = evaluateEkadashiObservance({
        dateStr,
        observer: VRINDAVAN,
        regionalCalendarSystem: "purnimanta",
        tradition: "gaudiya_vaishnava",
      });
      const s = evaluateEkadashiObservance({
        dateStr,
        observer: VRINDAVAN,
        regionalCalendarSystem: "purnimanta",
        tradition: "smarta",
      });

      if (v.ruleId === "vaishnava_dashami_viddha_shift_to_dvadashi") viddhaShifts += 1;
      if (v.isMahadvadashi) mahadvadashis += 1;
      if (v.isEkadashiFastingDay !== s.isEkadashiFastingDay) smartaVaishnavaSplits += 1;
    }

    console.info("[Gate 3 H1 2026 Vrindavan Observance Audit]", {
      checkedDays: windows.length,
      viddhaShifts,
      mahadvadashis,
      smartaVaishnavaSplits,
    });

    expect(viddhaShifts + mahadvadashis).toBeGreaterThanOrEqual(1);
    expect(smartaVaishnavaSplits).toBeGreaterThanOrEqual(1);
  }, 120_000);

  it("handles polar missing sunrise, DST transitions, regional labels, and determinism", () => {
    const polar = evaluateEkadashiObservance({
      dateStr: "2026-12-21",
      observer: { latitude: 78.2232, longitude: 15.6267, timezone: "Arctic/Longyearbyen" },
      regionalCalendarSystem: "purnimanta",
      tradition: "gaudiya_vaishnava",
    });
    expect(polar.uncertaintyStatus).toBe("polar_no_sunrise_fallback");
    expect(polar.calculationInputs.sunriseUtc).toBeNull();
    expect(polar.isEkadashiFastingDay).toBe(false);

    // Determinism & regional separation
    const r1 = evaluateEkadashiObservance({
      dateStr: "2026-01-14",
      observer: CHENNAI,
      regionalCalendarSystem: "tamil_solar",
      tradition: "smarta",
    });
    const r2 = evaluateEkadashiObservance({
      dateStr: "2026-01-14",
      observer: CHENNAI,
      regionalCalendarSystem: "tamil_solar",
      tradition: "smarta",
    });
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    expect(r1.calculationInputs.vedicMonthLabel).toBe("Thai");

    // DST day in New York
    const nyDst = evaluateEkadashiObservance({
      dateStr: "2026-03-08",
      observer: { latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
      regionalCalendarSystem: "purnimanta",
      tradition: "iskcon",
    });
    expect(nyDst.calculationInputs.sunriseLocal).toMatch(/^2026-03-08/);
  });

  it("profiles prewarmed month caching, memory footprint, concurrent reads, and invalidation", async () => {
    const prewarm = prewarmSmaranMonthCache([
      {
        year: 2026,
        month: 1,
        observer: VRINDAVAN,
        regionalCalendarSystem: "purnimanta",
      },
    ]);
    expect(prewarm.warmed).toBe(1);

    const stats = getSmaranMonthCacheStats();
    expect(stats.entries).toBe(1);
    expect(stats.estimatedBytes).toBeGreaterThan(0);

    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () =>
        Promise.resolve().then(() =>
          evaluateControlledCalendarMonth({
            year: 2026,
            month: 1,
            todayStr: "2026-01-14",
            observer: VRINDAVAN,
            regionalCalendarSystem: "purnimanta",
            religiousTradition: "gaudiya_vaishnava",
            mode: "smaran_shadow",
          })
        )
      )
    );

    expect(concurrent.every((c) => c.cacheHit)).toBe(true);
    console.info("[Gate 3 Prewarmed Cache Profile]", {
      prewarmMs: prewarm.totalMs,
      warmHitMs: concurrent[0]!.computeTimeMs,
      estimatedBytes: stats.estimatedBytes,
    });

    invalidateSmaranMonthCache();
    expect(getSmaranMonthCacheStats().entries).toBe(0);
  }, 60_000);
});
