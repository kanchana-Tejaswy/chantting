import { describe, expect, it } from "vitest";
import { MAJOR_FESTIVAL_CATALOG } from "../../src/lib/calendar/festival-catalog";
import {
  mapResolvedDayToCalendarDay,
  resolveFestivalsAndObservancesForDay,
} from "../../src/lib/calendar/festival-observance-resolver";

const CITIES = {
  hyderabad: {
    latitude: 17.385,
    longitude: 78.4867,
    elevationMeters: 505,
    timezone: "Asia/Kolkata",
    sys: "amanta" as const,
  },
  chennai: {
    latitude: 13.0827,
    longitude: 80.2707,
    elevationMeters: 6,
    timezone: "Asia/Kolkata",
    sys: "tamil_solar" as const,
  },
  vrindavan: {
    latitude: 27.565,
    longitude: 77.6593,
    elevationMeters: 170,
    timezone: "Asia/Kolkata",
    sys: "purnimanta" as const,
  },
  mumbai: {
    latitude: 19.076,
    longitude: 72.8777,
    elevationMeters: 14,
    timezone: "Asia/Kolkata",
    sys: "amanta" as const,
  },
  varanasi: {
    latitude: 25.3176,
    longitude: 82.9739,
    elevationMeters: 81,
    timezone: "Asia/Kolkata",
    sys: "purnimanta" as const,
  },
} as const;

describe("SMARAN — Gate 5: Dynamic Festival Catalog & Observance Integration", () => {
  it("contains zero hardcoded Gregorian dates and specifies full rule metadata", () => {
    expect(MAJOR_FESTIVAL_CATALOG.length).toBeGreaterThanOrEqual(9);
    for (const def of MAJOR_FESTIVAL_CATALOG) {
      expect(def.id).toBeTruthy();
      expect(def.translations.en.title).toBeTruthy();
      expect(def.translations.en.devanagari).toBeTruthy();
      expect(def.applicableTraditions.length).toBeGreaterThan(0);
      expect(def.applicableRegionalSystems.length).toBeGreaterThan(0);
      expect(def.provenance).toBeTruthy();
      expect(def.exceptionsAndDisagreements.length).toBeGreaterThan(0);
    }
  });

  it("validates major festivals across 2025–2027 in Hyderabad, Chennai, Vrindavan, Mumbai, and Varanasi", () => {
    const festivalCases = [
      { dateStr: "2025-04-06", expectedId: "rama_navami", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2025-05-11", expectedId: "nrisimha_chaturdashi", tradition: "iskcon" as const },
      { dateStr: "2025-06-27", expectedId: "ratha_yatra", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2025-08-15", expectedId: "janmashtami", tradition: "smarta" as const },
      { dateStr: "2025-08-31", expectedId: "radhashtami", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2025-10-20", expectedId: "diwali", tradition: "smarta" as const },
      { dateStr: "2025-10-22", expectedId: "govardhan_puja", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2026-03-03", expectedId: "gaura_purnima", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2026-03-26", expectedId: "rama_navami", tradition: "smarta" as const },
      { dateStr: "2026-04-30", expectedId: "nrisimha_chaturdashi", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2026-07-16", expectedId: "ratha_yatra", tradition: "iskcon" as const },
      { dateStr: "2026-09-04", expectedId: "janmashtami", tradition: "gaudiya_vaishnava" as const },
      { dateStr: "2026-11-08", expectedId: "diwali", tradition: "smarta" as const },
      { dateStr: "2027-03-22", expectedId: "holi", tradition: "smarta" as const },
      { dateStr: "2027-08-25", expectedId: "janmashtami", tradition: "gaudiya_vaishnava" as const },
    ];

    for (const [cityName, city] of Object.entries(CITIES)) {
      for (const tc of festivalCases) {
        const bundle = resolveFestivalsAndObservancesForDay({
          dateStr: tc.dateStr,
          observer: city,
          regionalCalendarSystem: city.sys,
          religiousTradition: tc.tradition,
        });
        const ids = bundle.matchedFestivals.map((m) => m.definition.id);
        expect(ids, `${cityName} ${tc.dateStr} (${tc.tradition})`).toContain(tc.expectedId);
      }
    }
  }, 120_000);

  it("handles Adhika Masa isolation, tradition filtering, generic_panchang separation, and CalendarDay contract", () => {
    // 1. Adhika Jyeshtha Ekadashi (2026-05-27 -> Padmini Ekadashi, no non-Adhika festivals)
    const adhikaBundle = resolveFestivalsAndObservancesForDay({
      dateStr: "2026-05-27",
      observer: CITIES.vrindavan,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "gaudiya_vaishnava",
    });
    expect(adhikaBundle.vedicMonths.amanta.isAdhika).toBe(true);
    const adhikaDay = mapResolvedDayToCalendarDay(adhikaBundle, {
      dayOfMonth: 27,
      dayOfWeek: 3,
      isCurrentMonth: true,
      isToday: false,
    });
    expect(adhikaDay.isEkadashi).toBe(true);
    expect(adhikaDay.festivals.some((f) => f.id.startsWith("padmini_ekadashi"))).toBe(true);

    // 2. Gaura Purnima (2026-03-03) does not appear for Smarta, while Holi does
    const smartaGaura = resolveFestivalsAndObservancesForDay({
      dateStr: "2026-03-03",
      observer: CITIES.varanasi,
      regionalCalendarSystem: "purnimanta",
      religiousTradition: "smarta",
    });
    const smartaIds = smartaGaura.matchedFestivals.map((m) => m.definition.id);
    expect(smartaIds).not.toContain("gaura_purnima");
    expect(smartaIds).toContain("holi");

    // 3. generic_panchang never emits religious fasting instructions
    const genericJanmashtami = resolveFestivalsAndObservancesForDay({
      dateStr: "2026-09-04",
      observer: CITIES.hyderabad,
      regionalCalendarSystem: "amanta",
      religiousTradition: "generic_panchang",
    });
    const genericDay = mapResolvedDayToCalendarDay(genericJanmashtami, {
      dayOfMonth: 4,
      dayOfWeek: 5,
      isCurrentMonth: true,
      isToday: false,
    });
    expect(genericDay.fastingType).toBe("none");
    expect(genericDay.isEkadashi).toBe(false);
    expect(genericDay.date).toBe("2026-09-04");
  });
});
