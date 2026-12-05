import { describe, expect, it } from "vitest";
import type { GeodeticObserver } from "@/lib/smaran-astronomy/local-sky";
import { computeLocalPanchangDay } from "@/lib/smaran-astronomy/local-panchang-day";
import {
  ALL_30_TITHI_NAMES,
  FIXED_KARANA_NAMES_4,
  getKaranaAt,
  getNakshatraAt,
  getTithiAt,
  getYogaAt,
  NAKSHATRA_NAMES_27,
  REPEATING_KARANA_NAMES_7,
  searchLunarPhaseInstant,
  YOGA_NAMES_27,
} from "@/lib/smaran-astronomy/panchang-elements";
import { computeVedicMonths } from "@/lib/smaran-astronomy/vedic-months";

const OBSERVERS: Record<string, GeodeticObserver> = {
  hyderabad: { latitude: 17.385, longitude: 78.4867, timezone: "Asia/Kolkata" },
  chennai: { latitude: 13.0827, longitude: 80.2707, timezone: "Asia/Kolkata" },
  vrindavan: { latitude: 27.5806, longitude: 77.7006, timezone: "Asia/Kolkata" },
  newYork: { latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
  london: { latitude: 51.5074, longitude: -0.1278, timezone: "Europe/London" },
};

function diffMinutes(actual: Date, refIso: string): number {
  return Math.abs(actual.getTime() - Date.parse(refIso)) / 60000;
}

describe("SMARAN — Days 51–65 Independent Panchang Calculation Engine", () => {
  it("covers all 30 Tithis, 27 Nakshatras, 27 Yogas, and all 11 Karanas (including fixed positions)", () => {
    const startMs = Date.parse("2026-01-18T19:53:00Z"); // Just after Jan 2026 New Moon
    const seenTithis = new Set<string>();
    const seenNakshatras = new Set<string>();
    const seenYogas = new Set<string>();
    const seenKaranas = new Set<string>();
    const fixedPositions = new Map<number, string>();

    // Sample every 4 hours for 30 days (180 samples)
    for (let h = 0; h <= 30 * 24; h += 4) {
      const dt = new Date(startMs + h * 3600 * 1000);
      const t = getTithiAt(dt);
      const n = getNakshatraAt(dt);
      const y = getYogaAt(dt);
      const k = getKaranaAt(dt);

      seenTithis.add(t.fullName);
      seenNakshatras.add(n.name);
      seenYogas.add(y.name);
      seenKaranas.add(k.name);
      if (k.isFixed) {
        fixedPositions.set(k.index1to60, k.name);
      }
    }

    for (const name of ALL_30_TITHI_NAMES) {
      expect(seenTithis.has(name), `Missing Tithi ${name}`).toBe(true);
    }
    for (const name of NAKSHATRA_NAMES_27) {
      expect(seenNakshatras.has(name), `Missing Nakshatra ${name}`).toBe(true);
    }
    for (const name of YOGA_NAMES_27) {
      expect(seenYogas.has(name), `Missing Yoga ${name}`).toBe(true);
    }
    for (const name of [...REPEATING_KARANA_NAMES_7, ...FIXED_KARANA_NAMES_4]) {
      expect(seenKaranas.has(name), `Missing Karana ${name}`).toBe(true);
    }

    // Verify exact traditional fixed Karana positions (1, 58, 59, 60)
    expect(fixedPositions.get(1)).toBe("Kimstughna");
    expect(fixedPositions.get(58)).toBe("Shakuni");
    expect(fixedPositions.get(59)).toBe("Chatushpada");
    expect(fixedPositions.get(60)).toBe("Naga");
  });

  it("matches USNO New Moon & Full Moon and DrikPanchang Tithi & Nakshatra transitions", () => {
    // 1. New Moon & Full Moon vs USNO
    const nmJan = searchLunarPhaseInstant(0, new Date("2026-01-18T00:00:00Z"), 3)!;
    const fmMar = searchLunarPhaseInstant(180, new Date("2026-03-02T00:00:00Z"), 3)!;
    expect(nmJan).not.toBeNull();
    expect(fmMar).not.toBeNull();
    const nmDiff = diffMinutes(nmJan, "2026-01-18T19:52:00Z");
    const fmDiff = diffMinutes(fmMar, "2026-03-03T11:38:00Z");
    expect(nmDiff).toBeLessThan(1.5);
    expect(fmDiff).toBeLessThan(1.5);

    // 2. Nirjala Ekadashi Tithi (Shukla 11) in Hyderabad vs DrikPanchang (Jun 24 18:12 .. Jun 25 20:09 IST)
    const jun25Hyd = computeLocalPanchangDay("2026-06-25", OBSERVERS.hyderabad!);
    const shukla11 = jun25Hyd.tithisInCivilDay.find((t) => t.value.index1to30 === 11)!;
    expect(shukla11).toBeDefined();
    const nirjalaStartDiff = diffMinutes(shukla11.startUtc, "2026-06-24T18:12:00+05:30");
    const nirjalaEndDiff = diffMinutes(shukla11.endUtc, "2026-06-25T20:09:00+05:30");
    expect(nirjalaStartDiff).toBeLessThan(1.5);
    expect(nirjalaEndDiff).toBeLessThan(1.5);

    // 3. Janmashtami Tithi (Krishna 8) & Rohini Nakshatra on 2026-09-04 vs DrikPanchang
    const sep4Vrn = computeLocalPanchangDay("2026-09-04", OBSERVERS.vrindavan!);
    const krishna8 = sep4Vrn.tithisInCivilDay.find((t) => t.value.index1to30 === 23)!;
    const rohini = sep4Vrn.nakshatrasInCivilDay.find((n) => n.value.name === "Rohini")!;
    expect(krishna8).toBeDefined();
    expect(rohini).toBeDefined();

    const janmStartDiff = diffMinutes(krishna8.startUtc, "2026-09-04T02:25:00+05:30");
    const janmEndDiff = diffMinutes(krishna8.endUtc, "2026-09-05T00:13:00+05:30");
    const rohStartDiff = diffMinutes(rohini.startUtc, "2026-09-04T00:29:00+05:30");
    const rohEndDiff = diffMinutes(rohini.endUtc, "2026-09-04T23:04:00+05:30");

    expect(janmStartDiff).toBeLessThan(1.5);
    expect(janmEndDiff).toBeLessThan(1.5);
    expect(rohStartDiff).toBeLessThan(1.5);
    expect(rohEndDiff).toBeLessThan(1.5);

    console.log("[SMARAN Panchang Transition Benchmarks (min)]", {
      newMoonJan2026DiffMin: Number(nmDiff.toFixed(2)),
      fullMoonMar2026DiffMin: Number(fmDiff.toFixed(2)),
      shukla11StartDiffMin: Number(nirjalaStartDiff.toFixed(2)),
      shukla11EndDiffMin: Number(nirjalaEndDiff.toFixed(2)),
      krishna8StartDiffMin: Number(janmStartDiff.toFixed(2)),
      krishna8EndDiffMin: Number(janmEndDiff.toFixed(2)),
      rohiniStartDiffMin: Number(rohStartDiff.toFixed(2)),
      rohiniEndDiffMin: Number(rohEndDiff.toFixed(2)),
    });
  });

  it("handles multiple transitions in one civil day, sunrise-adjacent transitions, and midnight/timezone boundaries across 5 cities", () => {
    // 2026-03-03 Full Moon (11:38 UTC):
    // - NYC sunrise is ~11:28 UTC (10 min before Full Moon -> Purnima at sunrise, Krishna Pratipat starts 10 min after sunrise!)
    const mar3Nyc = computeLocalPanchangDay("2026-03-03", OBSERVERS.newYork!);
    expect(mar3Nyc.tithiAtSunrise.fullName).toBe("Purnima");
    expect(mar3Nyc.tithisInCivilDay.length).toBeGreaterThanOrEqual(2);
    expect(mar3Nyc.karanasInCivilDay.length).toBeGreaterThanOrEqual(2);

    // - London sunrise is ~06:42 UTC (Purnima at sunrise, Krishna Pratipat begins at 11:38 GMT)
    const mar3Lon = computeLocalPanchangDay("2026-03-03", OBSERVERS.london!);
    expect(mar3Lon.tithiAtSunrise.fullName).toBe("Purnima");
    expect(mar3Lon.tithisInCivilDay.some((t) => t.value.fullName === "Krishna Pratipat")).toBe(true);

    // 2026-09-04 UTC/local midnight crossing (Krishna Ashtami ends ~00:13 IST on Sep 5, ~14:43 EDT on Sep 4)
    const sep4Hyd = computeLocalPanchangDay("2026-09-04", OBSERVERS.hyderabad!);
    const sep4Che = computeLocalPanchangDay("2026-09-04", OBSERVERS.chennai!);
    const sep4Nyc = computeLocalPanchangDay("2026-09-04", OBSERVERS.newYork!);

    expect(sep4Hyd.tithiAtSunrise.fullName).toBe("Krishna Ashtami");
    expect(sep4Che.tithiAtSunrise.fullName).toBe("Krishna Ashtami");
    expect(sep4Nyc.tithiAtSunrise.fullName).toBe("Krishna Ashtami");

    // In NYC, Navami begins on Sep 4 (~14:43 EDT), whereas in IST it begins on Sep 5 (~00:13 IST)
    expect(sep4Nyc.tithisInCivilDay.some((t) => t.value.fullName === "Krishna Navami")).toBe(true);
    expect(sep4Hyd.tithisInCivilDay.some((t) => t.value.fullName === "Krishna Navami")).toBe(false);

    // DST transition day (2026-03-08 in New York, 2026-03-29 in London)
    const dstNyc = computeLocalPanchangDay("2026-03-08", OBSERVERS.newYork!);
    const dstLon = computeLocalPanchangDay("2026-03-29", OBSERVERS.london!);
    expect(dstNyc.anchorType).toBe("sunrise");
    expect(dstLon.anchorType).toBe("sunrise");
  });

  it("detects Adhika Masa, Amanta vs Purnimanta transitions, and Solar Sankranti boundaries", () => {
    // 2026-05-15: Regular Vaishakha
    const may15Hyd = computeVedicMonths("2026-05-15", OBSERVERS.hyderabad!);
    expect(may15Hyd.amanta.isAdhika).toBe(false);
    expect(may15Hyd.amanta.name).toBe("Vaishakha");

    // 2026-05-25: Inside Adhika Jyeshtha (0 Sankrantis between May 16 and Jun 15 New Moons)
    const may25Hyd = computeVedicMonths("2026-05-25", OBSERVERS.hyderabad!);
    expect(may25Hyd.synodicMonth.sankrantiCount).toBe(0);
    expect(may25Hyd.amanta.isAdhika).toBe(true);
    expect(may25Hyd.amanta.name).toBe("Adhika Jyeshtha");
    expect(may25Hyd.purnimanta.name).toBe("Adhika Jyeshtha");

    // 2026-06-25: Regular Nija Jyeshtha
    const jun25Hyd = computeVedicMonths("2026-06-25", OBSERVERS.hyderabad!);
    expect(jun25Hyd.synodicMonth.sankrantiCount).toBe(1);
    expect(jun25Hyd.amanta.isAdhika).toBe(false);
    expect(jun25Hyd.amanta.name).toBe("Jyeshtha");

    // 2026-09-04 (Krishna Ashtami): Amanta = Shravana, Purnimanta = Bhadrapada
    const sep4Hyd = computeVedicMonths("2026-09-04", OBSERVERS.hyderabad!);
    expect(sep4Hyd.amanta.name).toBe("Shravana");
    expect(sep4Hyd.purnimanta.name).toBe("Bhadrapada");

    // Solar Sankranti detection: Makara (2026-01-14) & Mesha (2026-04-14) vs DrikPanchang
    const jan14Che = computeVedicMonths("2026-01-14", OBSERVERS.chennai!);
    const apr14Che = computeVedicMonths("2026-04-14", OBSERVERS.chennai!);
    expect(jan14Che.solarRashi.sankrantiOnDay?.rashiName).toBe("Makara");
    expect(apr14Che.solarRashi.sankrantiOnDay?.rashiName).toBe("Mesha");

    const makaraDiff = diffMinutes(
      jan14Che.solarRashi.sankrantiOnDay!.instantUtc,
      "2026-01-14T15:13:00+05:30"
    );
    const meshaDiff = diffMinutes(
      apr14Che.solarRashi.sankrantiOnDay!.instantUtc,
      "2026-04-14T09:39:00+05:30"
    );
    expect(makaraDiff).toBeLessThan(1.5);
    expect(meshaDiff).toBeLessThan(1.5);
  });
});
