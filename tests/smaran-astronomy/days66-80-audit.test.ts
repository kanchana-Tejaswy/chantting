import { describe, expect, it } from "vitest";
import {
  computeLocalSunriseSunset,
  validateObserver,
  type GeodeticObserver,
} from "@/lib/smaran-astronomy/local-sky";
import { computeLocalPanchangDay } from "@/lib/smaran-astronomy/local-panchang-day";
import { computeLunarPositionAtTt } from "@/lib/smaran-astronomy/lunar-theory";
import {
  bisectAngleCrossing,
  findElementTransitionsInWindow,
  getElongationAt,
  getNakshatraAt,
  getSiderealMoonLonAt,
  getSiderealSumAt,
  getYogaAt,
  searchLunarPhaseInstant,
} from "@/lib/smaran-astronomy/panchang-elements";
import { SECONDS_PER_DAY, utcToTerrestrialTime } from "@/lib/smaran-astronomy/time-scales";
import { computeVedicMonths } from "@/lib/smaran-astronomy/vedic-months";
import { JPL_HORIZONS_FIXTURES } from "./fixtures/jpl-horizons-fixtures";
import { USNO_SUNRISE_FIXTURES } from "./fixtures/usno-sunrise-fixtures";
import {
  USNO_EXTRA_CITIES_SUNRISE,
  USNO_MOON_PHASES_2025_2027,
} from "./fixtures/usno-2025-2027-fixtures";

const SEVEN_CITIES: Record<string, GeodeticObserver> = {
  hyderabad: { latitude: 17.385, longitude: 78.4867, timezone: "Asia/Kolkata" },
  chennai: { latitude: 13.0827, longitude: 80.2707, timezone: "Asia/Kolkata" },
  vrindavan: { latitude: 27.5806, longitude: 77.7006, timezone: "Asia/Kolkata" },
  mumbai: { latitude: 19.076, longitude: 72.8777, timezone: "Asia/Kolkata" },
  varanasi: { latitude: 25.3176, longitude: 82.9739, timezone: "Asia/Kolkata" },
  newYork: { latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
  london: { latitude: 51.5074, longitude: -0.1278, timezone: "Europe/London" },
};

function parseUsnoLocalToUtc(dateStr: string, hhmm: string, tzOffsetHours: number): Date {
  const [hh, mm] = hhmm.split(":").map(Number);
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, hh!, mm!, 0) - tzOffsetHours * 3600 * 1000);
}

describe("SMARAN — Days 66–80 Independent Panchang Validation & Hardening", () => {
  it("validates Lunar ecliptic latitude against all 45 JPL Horizons DE441 fixtures (1900–2100)", () => {
    const errors = JPL_HORIZONS_FIXTURES.map((fx) => {
      const year = new Date(fx.isoUtc).getUTCFullYear();
      const jdTt =
        year >= 2017
          ? fx.jdUtc + 69.184 / SECONDS_PER_DAY
          : fx.jdUtc + utcToTerrestrialTime(new Date(fx.isoUtc)).deltaTSeconds / SECONDS_PER_DAY;
      const moon = computeLunarPositionAtTt(jdTt, new Date(fx.isoUtc));
      const absArcsec = Math.abs(moon.apparentLatitudeDeg - fx.moonLatDeg) * 3600;
      return { label: fx.label, isoUtc: fx.isoUtc, absArcsec };
    });

    const sorted = [...errors].sort((a, b) => a.absArcsec - b.absArcsec);
    const meanArcsec = errors.reduce((s, e) => s + e.absArcsec, 0) / errors.length;
    const worst = sorted[sorted.length - 1]!;

    console.log("[Lunar Latitude vs JPL DE441 (45 pts, 1900..2100)]", {
      meanArcsec: Number(meanArcsec.toFixed(3)),
      maxArcsec: Number(worst.absArcsec.toFixed(3)),
      worstCase: `${worst.label} (${worst.isoUtc})`,
    });

    expect(worst.absArcsec).toBeLessThanOrEqual(15.0);
  });

  it("validates all 74 USNO New Moon & Full Moon instants across 2025–2027", () => {
    const diffsSec: { phase: string; ref: string; absSec: number }[] = [];

    for (const fx of USNO_MOON_PHASES_2025_2027) {
      const refDate = new Date(fx.isoUtc);
      const targetDeg = fx.phase === "New Moon" ? 0 : 180;
      const startProbe = new Date(refDate.getTime() - 24 * 3600 * 1000);
      const found = searchLunarPhaseInstant(targetDeg, startProbe, 3);
      expect(found, `${fx.phase} ${fx.isoUtc}`).not.toBeNull();

      const absSec = Math.abs(found!.getTime() - refDate.getTime()) / 1000;
      diffsSec.push({ phase: fx.phase, ref: fx.isoUtc, absSec });
      // USNO publishes minute-rounded UTC times + ~6s Delta-T uncertainty -> <= 60s
      expect(absSec, `${fx.phase} ${fx.isoUtc}`).toBeLessThanOrEqual(60);
    }

    const sorted = [...diffsSec].sort((a, b) => a.absSec - b.absSec);
    const meanSec = diffsSec.reduce((s, d) => s + d.absSec, 0) / diffsSec.length;
    const worst = sorted[sorted.length - 1]!;

    console.log("[74 USNO Moon Phases 2025-2027]", {
      count: diffsSec.length,
      meanSec: Number(meanSec.toFixed(1)),
      maxSec: Number(worst.absSec.toFixed(1)),
      worstCase: `${worst.phase} ${worst.ref}`,
    });
  });

  it("validates Sunrise & Sunset against 35 USNO fixtures across all 7 cities", () => {
    const allSunFixtures = [...USNO_SUNRISE_FIXTURES, ...USNO_EXTRA_CITIES_SUNRISE];
    expect(allSunFixtures.length).toBe(35);

    const riseErrs: number[] = [];
    const setErrs: number[] = [];

    for (const fx of allSunFixtures) {
      const res = computeLocalSunriseSunset(fx.date, {
        latitude: fx.latitude,
        longitude: fx.longitude,
        timezone: fx.timezone,
      });
      expect(res.sunrise).not.toBeNull();
      expect(res.sunset).not.toBeNull();

      const rDiff = Math.abs(
        res.sunrise!.getTime() -
          parseUsnoLocalToUtc(fx.date, fx.usnoRiseLocal!, fx.tzOffsetHours).getTime()
      ) / 1000;
      const sDiff = Math.abs(
        res.sunset!.getTime() -
          parseUsnoLocalToUtc(fx.date, fx.usnoSetLocal!, fx.tzOffsetHours).getTime()
      ) / 1000;

      riseErrs.push(rDiff);
      setErrs.push(sDiff);
      expect(rDiff, `${fx.cityName} ${fx.date} rise`).toBeLessThanOrEqual(75);
      expect(sDiff, `${fx.cityName} ${fx.date} set`).toBeLessThanOrEqual(75);
    }

    console.log("[35 USNO Sunrise/Sunset across 7 Cities]", {
      riseMeanSec: Number((riseErrs.reduce((a, b) => a + b, 0) / riseErrs.length).toFixed(1)),
      riseMaxSec: Number(Math.max(...riseErrs).toFixed(1)),
      setMeanSec: Number((setErrs.reduce((a, b) => a + b, 0) / setErrs.length).toFixed(1)),
      setMaxSec: Number(Math.max(...setErrs).toFixed(1)),
    });
  });

  it("validates 36 dates across 2025–2027 across all 7 cities + DST & regional conventions", () => {
    const dates2025to2027 = [
      // 2025 (9 dates)
      "2025-01-14", "2025-02-26", "2025-03-09", "2025-03-14", "2025-05-12",
      "2025-08-16", "2025-10-21", "2025-11-02", "2025-12-31",
      // 2026 (18 dates including Adhika Jyeshtha, equinoxes, solstices, DST, New/Full Moons)
      "2026-01-01", "2026-01-14", "2026-01-18", "2026-03-03", "2026-03-08",
      "2026-03-20", "2026-03-29", "2026-04-14", "2026-05-16", "2026-05-25",
      "2026-06-21", "2026-06-25", "2026-09-04", "2026-09-23", "2026-10-25",
      "2026-11-01", "2026-12-21", "2026-12-31",
      // 2027 (9 dates)
      "2027-01-01", "2027-01-14", "2027-03-14", "2027-03-21", "2027-05-20",
      "2027-06-21", "2027-08-25", "2027-11-07", "2027-12-31",
    ];
    expect(dates2025to2027.length).toBeGreaterThanOrEqual(30);

    for (const dateStr of dates2025to2027) {
      for (const [city, observer] of Object.entries(SEVEN_CITIES)) {
        const day = computeLocalPanchangDay(dateStr, observer);
        expect(day.date, `${city} ${dateStr}`).toBe(dateStr);
        expect(day.anchorType, `${city} ${dateStr}`).toBe("sunrise");
        expect(day.tithisInCivilDay.length, `${city} ${dateStr} tithis`).toBeGreaterThanOrEqual(1);
        expect(day.nakshatrasInCivilDay.length, `${city} ${dateStr} naks`).toBeGreaterThanOrEqual(1);
        expect(day.yogasInCivilDay.length, `${city} ${dateStr} yogas`).toBeGreaterThanOrEqual(1);
        expect(day.karanasInCivilDay.length, `${city} ${dateStr} karanas`).toBeGreaterThanOrEqual(2);
      }
    }

    // Verify historical Kshaya Masa case: 1983-01-25 (Pausha-Magha Kshaya, 2 Sankrantis in one synodic month)
    const kshaya1983 = computeVedicMonths("1983-01-25", SEVEN_CITIES.hyderabad!);
    expect(kshaya1983.synodicMonth.sankrantiCount).toBe(2);
    expect(kshaya1983.amanta.isKshaya).toBe(true);
    expect(kshaya1983.amanta.kshayaSkippedMonth).toBe("Pausha");
  }, 120_000);

  it("verifies numerical wraparound, 45-step bisection precision, polar extremes, and invalid input guards", () => {
    // 1. 0/360 wraparound precision on New Moon (2026-01-18), Revati->Ashwini, Vaidhriti->Vishkambha
    const nm = bisectAngleCrossing(
      getElongationAt,
      0,
      Date.parse("2026-01-18T18:00:00Z"),
      Date.parse("2026-01-18T22:00:00Z")
    );
    const elongAtNm = getElongationAt(nm);
    expect(Math.min(elongAtNm, 360 - elongAtNm)).toBeLessThan(1e-7);

    // Verify Revati -> Ashwini (0 deg sidereal Moon) wraparound
    const nakshatraWindow = findElementTransitionsInWindow({
      angleDegFn: getSiderealMoonLonAt,
      totalSegments: 27,
      windowStartUtc: new Date("2026-01-20T00:00:00Z"),
      windowEndUtc: new Date("2026-01-30T00:00:00Z"),
      buildValue: getNakshatraAt,
    });
    const ashwini = nakshatraWindow.find((n) => n.value.index1to27 === 1)!;
    expect(ashwini).toBeDefined();
    const moonAtWrap = getSiderealMoonLonAt(ashwini.startUtc);
    expect(Math.min(moonAtWrap, 360 - moonAtWrap)).toBeLessThan(1e-7);

    // Verify Vaidhriti -> Vishkambha (0 deg sidereal Sun + Moon) wraparound
    const yogaWindow = findElementTransitionsInWindow({
      angleDegFn: getSiderealSumAt,
      totalSegments: 27,
      windowStartUtc: new Date("2026-01-01T00:00:00Z"),
      windowEndUtc: new Date("2026-02-05T00:00:00Z"),
      buildValue: getYogaAt,
    });
    const vishkambha = yogaWindow.find((y) => y.value.index1to27 === 1)!;
    expect(vishkambha).toBeDefined();
    const sumAtWrap = getSiderealSumAt(vishkambha.startUtc);
    expect(Math.min(sumAtWrap, 360 - sumAtWrap)).toBeLessThan(1e-7);

    // 2. High-latitude Polar Day / Polar Night fallback in local-panchang-day
    const svalbardSummer = computeLocalPanchangDay("2026-06-21", {
      latitude: 78.2232,
      longitude: 15.6267,
      timezone: "Arctic/Longyearbyen",
    });
    expect(svalbardSummer.daylightStatus).toBe("polar_day");
    expect(svalbardSummer.sunriseUtc).toBeNull();
    expect(svalbardSummer.anchorType).toBe("solar_transit_fallback");
    expect(svalbardSummer.tithiAtSunrise.index1to30).toBeGreaterThanOrEqual(1);

    const svalbardWinter = computeLocalPanchangDay("2026-12-21", {
      latitude: 78.2232,
      longitude: 15.6267,
      timezone: "Arctic/Longyearbyen",
    });
    expect(svalbardWinter.daylightStatus).toBe("polar_night");
    expect(svalbardWinter.anchorType).toBe("solar_transit_fallback");

    // 3. Invalid coordinates & invalid IANA timezone guards
    expect(() =>
      validateObserver({ latitude: 95, longitude: 0, timezone: "UTC" })
    ).toThrow(RangeError);
    expect(() =>
      validateObserver({ latitude: 0, longitude: 185, timezone: "UTC" })
    ).toThrow(RangeError);
    expect(() =>
      validateObserver({ latitude: Number.NaN, longitude: 0, timezone: "UTC" })
    ).toThrow(RangeError);
    expect(() =>
      validateObserver({ latitude: 17, longitude: 78, timezone: "Invalid/Timezone_XYZ" })
    ).toThrow();
  });
});
