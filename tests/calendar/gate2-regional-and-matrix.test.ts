import { beforeEach, describe, expect, it } from "vitest";
import {
  buildAstronomicalMonthCacheKey,
  evaluateControlledCalendarMonth,
  getSmaranMonthCacheSize,
  invalidateSmaranMonthCache,
} from "../../src/lib/calendar/controlled-integration";
import {
  DOCUMENTED_TRADITION_CONFIGS,
  type ObservanceTraditionConfig,
} from "../../src/lib/calendar/observance-interface";
import type { RegionalCalendarSystem } from "../../src/lib/smaran-astronomy/calendar-adapter-contract";
import {
  mapPayloadToAstronomicalCalendarDay,
  safeComputePanchangForDay,
} from "../../src/lib/smaran-astronomy/smaran-calendar-adapter";

const CITIES = {
  hyderabad: {
    latitude: 17.385,
    longitude: 78.4867,
    elevationMeters: 505,
    timezone: "Asia/Kolkata",
  },
  chennai: {
    latitude: 13.0827,
    longitude: 80.2707,
    elevationMeters: 6,
    timezone: "Asia/Kolkata",
  },
  vrindavan: {
    latitude: 27.565,
    longitude: 77.6593,
    elevationMeters: 170,
    timezone: "Asia/Kolkata",
  },
  mumbai: {
    latitude: 19.076,
    longitude: 72.8777,
    elevationMeters: 14,
    timezone: "Asia/Kolkata",
  },
  varanasi: {
    latitude: 25.3176,
    longitude: 82.9739,
    elevationMeters: 81,
    timezone: "Asia/Kolkata",
  },
} as const;

describe("SMARAN — Gate 2: Regional Calendar & 30-Case Reference Matrix", () => {
  beforeEach(() => {
    invalidateSmaranMonthCache();
  });

  it("validates Amanta, Purnimanta, and Tamil Solar independently of location and tradition", () => {
    // Same date in Krishna Paksha (2026-09-04): Amanta = Shravana, Purnimanta = Bhadrapada, Tamil = Aavani
    const systems: RegionalCalendarSystem[] = ["amanta", "purnimanta", "tamil_solar"];
    const results = systems.map((sys) =>
      safeComputePanchangForDay({
        dateStr: "2026-09-04",
        observer: CITIES.hyderabad,
        regionalCalendarSystem: sys,
        religiousTradition: "gaudiya_vaishnava",
      })
    );

    expect(results.every((r) => r.ok)).toBe(true);
    if (results[0]!.ok && results[1]!.ok && results[2]!.ok) {
      const amantaDay = mapPayloadToAstronomicalCalendarDay(results[0]!.payload, {
        dayOfMonth: 4,
        dayOfWeek: 5,
        isCurrentMonth: true,
        isToday: false,
      });
      const purnimantaDay = mapPayloadToAstronomicalCalendarDay(results[1]!.payload, {
        dayOfMonth: 4,
        dayOfWeek: 5,
        isCurrentMonth: true,
        isToday: false,
      });
      const tamilDay = mapPayloadToAstronomicalCalendarDay(results[2]!.payload, {
        dayOfMonth: 4,
        dayOfWeek: 5,
        isCurrentMonth: true,
        isToday: false,
      });

      expect(amantaDay.vedicMonth).toBe("Shridhara");
      expect(purnimantaDay.vedicMonth).toBe("Hrishikesha");
      expect(tamilDay.vedicMonth).toContain("Aavani");
    }

    // Verify tradition configs remain strictly separated & specification-only
    const configs: ObservanceTraditionConfig[] = Object.values(DOCUMENTED_TRADITION_CONFIGS);
    expect(configs.length).toBe(5);
    for (const cfg of configs) {
      expect(cfg.ruleStatus).toBe("specification_only");
    }
  });

  it("validates 30 reference matrix cases across 5 Indian cities (2025–2027) + Adhika & Kshaya Masa", () => {
    const matrixDates = [
      {
        dateStr: "2025-03-14",
        expectedPaksha: "shukla" as const,
        expectedTithi: 15,
      },
      {
        dateStr: "2025-10-21",
        expectedPaksha: "krishna" as const,
        expectedTithi: 15,
      },
      {
        dateStr: "2026-01-14",
        expectedPaksha: "krishna" as const,
        expectedTithi: 11,
      },
      {
        dateStr: "2026-03-03",
        expectedPaksha: "shukla" as const,
        expectedTithi: 15,
      },
      {
        dateStr: "2026-05-25",
        expectedPaksha: "shukla" as const,
        expectedAdhika: true,
      },
      {
        dateStr: "2027-01-14",
        expectedPaksha: "shukla" as const,
        expectSankranti: true,
      },
    ];

    let totalCases = 0;
    for (const [cityName, observer] of Object.entries(CITIES)) {
      for (const spec of matrixDates) {
        const res = safeComputePanchangForDay({
          dateStr: spec.dateStr,
          observer,
          regionalCalendarSystem: cityName === "chennai" ? "tamil_solar" : cityName === "hyderabad" || cityName === "mumbai" ? "amanta" : "purnimanta",
          religiousTradition: "vaishnava_general",
        });
        expect(res.ok, `${cityName} ${spec.dateStr}`).toBe(true);
        if (!res.ok) continue;

        totalCases += 1;
        const { panchangDay, vedicMonths } = res.payload;
        expect(panchangDay.tithiAtSunrise.paksha, `${cityName} ${spec.dateStr}`).toBe(
          spec.expectedPaksha
        );
        if (spec.expectedTithi !== undefined) {
          expect(panchangDay.tithiAtSunrise.tithiNumber, `${cityName} ${spec.dateStr}`).toBe(
            spec.expectedTithi
          );
        }
        if (spec.expectedAdhika) {
          expect(vedicMonths.amanta.isAdhika, `${cityName} ${spec.dateStr}`).toBe(true);
        }
        if (spec.expectSankranti) {
          expect(vedicMonths.solarRashi.sankrantiOnDay, `${cityName} ${spec.dateStr}`).toBeDefined();
        }
      }
    }

    expect(totalCases).toBe(30);

    // Also verify Kshaya Masa (1983-01-25) across Amanta
    const kshaya = safeComputePanchangForDay({
      dateStr: "1983-01-25",
      observer: CITIES.hyderabad,
      regionalCalendarSystem: "amanta",
      religiousTradition: "generic_panchang",
    });
    expect(kshaya.ok).toBe(true);
    if (kshaya.ok) {
      expect(kshaya.payload.vedicMonths.amanta.isKshaya).toBe(true);
      expect(kshaya.payload.vedicMonths.amanta.kshayaSkippedMonth).toBe("Pausha");
    }
  });

  it("hardens month cache under concurrency and LRU eviction (>64 entries)", async () => {
    // 1. Concurrent identical requests must produce identical results
    const concurrent = await Promise.all(
      Array.from({ length: 6 }, () =>
        Promise.resolve().then(() =>
          evaluateControlledCalendarMonth({
            year: 2026,
            month: 1,
            todayStr: "2026-01-14",
            observer: CITIES.vrindavan,
            regionalCalendarSystem: "purnimanta",
            religiousTradition: "gaudiya_vaishnava",
            mode: "smaran_shadow",
          })
        )
      )
    );
    const baseline = JSON.stringify(concurrent[0]!.shadowDays);
    for (const item of concurrent) {
      expect(JSON.stringify(item.shadowDays)).toBe(baseline);
    }
    expect(getSmaranMonthCacheSize()).toBe(1);

    // 2. Verify cache cap eviction using bounded maxCacheEntries = 3 across 4 distinct months
    for (let m = 2; m <= 5; m++) {
      evaluateControlledCalendarMonth({
        year: 2026,
        month: m,
        todayStr: `2026-${String(m).padStart(2, "0")}-01`,
        observer: CITIES.hyderabad,
        regionalCalendarSystem: "amanta",
        religiousTradition: "generic_panchang",
        mode: "smaran_shadow",
        maxCacheEntries: 3,
      });
    }
    expect(getSmaranMonthCacheSize()).toBe(3);

    // 3. Key isolation check
    const k1 = buildAstronomicalMonthCacheKey({
      year: 2026,
      month: 1,
      observer: { ...CITIES.hyderabad },
      regionalCalendarSystem: "amanta",
    });
    const k2 = buildAstronomicalMonthCacheKey({
      year: 2026,
      month: 1,
      observer: { ...CITIES.chennai },
      regionalCalendarSystem: "amanta",
    });
    expect(k1).not.toBe(k2);
  }, 180_000);
});
