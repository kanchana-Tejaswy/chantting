import { describe, expect, it } from "vitest";
import type { GeographicObserver } from "@/lib/calendar/astronomy-adapter";
import { computeDailyAstronomicalPanchang } from "@/lib/calendar/panchang-elements";
import { getVedicMonthsForDate } from "@/lib/calendar/vedic-months";

const CITIES: Record<string, GeographicObserver> = {
  hyderabad: {
    latitude: 17.385,
    longitude: 78.4867,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  chennai: {
    latitude: 13.0827,
    longitude: 80.2707,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  vrindavan: {
    latitude: 27.5806,
    longitude: 77.7006,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  newYork: {
    latitude: 40.7128,
    longitude: -74.006,
    elevationMeters: 0,
    timezone: "America/New_York",
  },
};

describe("SMARAN — Phase 2: Vedic Panchang Core Engine & Month Systems", () => {
  it("computes all 5 Panchang limbs and contiguous transition windows across all 4 cities", () => {
    for (const [city, observer] of Object.entries(CITIES)) {
      const p = computeDailyAstronomicalPanchang("2026-09-04", observer);

      expect(p.date, city).toBe("2026-09-04");
      expect(p.timezone, city).toBe(observer.timezone);
      expect(p.sunrise, city).not.toBeNull();
      expect(p.sunset, city).not.toBeNull();
      expect(p.sunrise!.getTime()).toBeLessThan(p.sunset!.getTime());
      expect(p.vara.english).toBe("Friday");
      expect(p.vara.name).toBe("Shukravara");

      // Continuous transition windows within the civil day
      expect(p.tithisInCivilDay.length).toBeGreaterThanOrEqual(1);
      expect(p.nakshatrasInCivilDay.length).toBeGreaterThanOrEqual(1);
      expect(p.yogasInCivilDay.length).toBeGreaterThanOrEqual(1);
      expect(p.karanasInCivilDay.length).toBeGreaterThanOrEqual(2);

      for (const t of p.tithisInCivilDay) {
        expect(t.start.getTime()).toBeLessThan(t.end.getTime());
        expect(t.end.getTime()).toBeGreaterThan(p.civilDayStartUtc.getTime());
        expect(t.start.getTime()).toBeLessThan(p.civilDayEndUtc.getTime());
      }
    }
  });

  it("handles Tithi and Nakshatra transitions around midnight and across timezones", () => {
    // 2026-09-04 in IST: Krishna Ashtami starts ~02:25 IST and ends ~2026-09-05 00:13 IST
    const hydSep4 = computeDailyAstronomicalPanchang("2026-09-04", CITIES.hyderabad!);
    expect(hydSep4.tithiAtSunrise.paksha).toBe("krishna");
    expect(hydSep4.tithiAtSunrise.tithiNumber).toBe(8);
    expect(hydSep4.nakshatraAtSunrise.name).toBe("Rohini");

    // In New York (UTC-4 EDT), Krishna Ashtami starts Sep 3 ~16:55 EDT and ends Sep 4 ~14:43 EDT
    const nycSep4 = computeDailyAstronomicalPanchang("2026-09-04", CITIES.newYork!);
    expect(nycSep4.tithiAtSunrise.paksha).toBe("krishna");
    expect(nycSep4.tithiAtSunrise.tithiNumber).toBe(8);
    // In NYC, Navami (Tithi 9) also overlaps Sep 4 civil day after ~14:43 EDT
    expect(nycSep4.tithisInCivilDay.some((t) => t.value.tithiNumber === 9)).toBe(true);
    // In IST, Navami starts at ~00:13 IST on Sep 5, NOT on Sep 4
    expect(hydSep4.tithisInCivilDay.some((t) => t.value.tithiNumber === 9)).toBe(false);
  });

  it("detects Adhika Masa (Adhika Jyeshtha 2026) and regular Nija Jyeshtha astronomically", () => {
    // 2026-05-25 falls inside the synodic lunar month May 16 .. Jun 15, 2026 (0 Sankrantis -> Adhika Jyeshtha)
    const adhikaHyd = getVedicMonthsForDate("2026-05-25", CITIES.hyderabad!);
    expect(adhikaHyd.synodicWindow.sankrantiCount).toBe(0);
    expect(adhikaHyd.amanta.isAdhika).toBe(true);
    expect(adhikaHyd.amanta.name).toBe("Adhika Jyeshtha");
    expect(adhikaHyd.purnimanta.isAdhika).toBe(true);
    expect(adhikaHyd.purnimanta.name).toBe("Adhika Jyeshtha");

    // 2026-06-25 falls inside Jun 15 .. Jul 14, 2026 (Mithuna Sankranti -> Nija Jyeshtha)
    const nijaHyd = getVedicMonthsForDate("2026-06-25", CITIES.hyderabad!);
    expect(nijaHyd.synodicWindow.sankrantiCount).toBe(1);
    expect(nijaHyd.amanta.isAdhika).toBe(false);
    expect(nijaHyd.amanta.name).toBe("Jyeshtha");
    expect(nijaHyd.purnimanta.name).toBe("Jyeshtha");
  });

  it("distinguishes Amanta vs Purnimanta during Krishna Paksha", () => {
    // 2026-09-04 is Krishna Ashtami: Shravana in Amanta (Telangana/AP), Bhadrapada in Purnimanta (North India)
    const sep4Hyd = getVedicMonthsForDate("2026-09-04", CITIES.hyderabad!);
    expect(sep4Hyd.amanta.name).toBe("Shravana");
    expect(sep4Hyd.purnimanta.name).toBe("Bhadrapada");

    // During Shukla Paksha (e.g. 2026-08-24), Amanta and Purnimanta agree
    const aug24Hyd = getVedicMonthsForDate("2026-08-24", CITIES.hyderabad!);
    expect(aug24Hyd.amanta.name).toBe("Shravana");
    expect(aug24Hyd.purnimanta.name).toBe("Shravana");
  });

  it("computes Tamil Solar months and Sankranti ingress days accurately", () => {
    // 2026-01-13: Sun still in Dhanu -> Margazhi
    const jan13Che = getVedicMonthsForDate("2026-01-13", CITIES.chennai!);
    expect(jan13Che.tamilSolar.tamilName).toBe("Margazhi");
    expect(jan13Che.tamilSolar.sankrantiOnDay).toBeUndefined();

    // 2026-01-14: Makara Sankranti at ~15:12 IST (before sunset) -> Thai starts
    const jan14Che = getVedicMonthsForDate("2026-01-14", CITIES.chennai!);
    expect(jan14Che.tamilSolar.sankrantiOnDay?.rashi).toBe("Makara");
    expect(jan14Che.tamilSolar.tamilName).toBe("Thai");

    // 2026-04-14: Mesha Sankranti at ~09:38 IST (before sunset) -> Chithirai starts
    const apr14Che = getVedicMonthsForDate("2026-04-14", CITIES.chennai!);
    expect(apr14Che.tamilSolar.sankrantiOnDay?.rashi).toBe("Mesha");
    expect(apr14Che.tamilSolar.tamilName).toBe("Chithirai");
  });

  it("preserves New Moon and Full Moon boundaries in UTC and local timezones", () => {
    // 2026-03-03 Full Moon at 11:38 UTC = 17:08 IST (before sunset in Vrindavan) and 06:38 EST (New York)
    const mar3Vrn = computeDailyAstronomicalPanchang("2026-03-03", CITIES.vrindavan!);
    const mar3Nyc = computeDailyAstronomicalPanchang("2026-03-03", CITIES.newYork!);

    // At 06:43 IST sunrise in Vrindavan, Purnima (15) is active
    expect(mar3Vrn.tithiAtSunrise.paksha).toBe("shukla");
    expect(mar3Vrn.tithiAtSunrise.tithiNumber).toBe(15);

    // At 06:28 EST sunrise in NYC (11:28 UTC, 10 min before Full Moon), Purnima (15) is active,
    // and Krishna Pratipat (1) begins ~10 min after sunrise
    expect(mar3Nyc.tithiAtSunrise.paksha).toBe("shukla");
    expect(mar3Nyc.tithiAtSunrise.tithiNumber).toBe(15);
    expect(mar3Nyc.tithisInCivilDay.some((t) => t.value.paksha === "krishna" && t.value.tithiNumber === 1)).toBe(true);
  });
});
