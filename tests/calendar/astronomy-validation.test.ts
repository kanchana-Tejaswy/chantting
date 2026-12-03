import { describe, expect, it } from "vitest";
import {
  findTithiBoundaries,
  getAstronomicalTithiAt,
  getLocalSunriseSunset,
  getMoonPosition,
  getSunGeometricJ2000Position,
  getSunPosition,
  searchMoonPhase,
  type GeographicObserver,
} from "@/lib/calendar/astronomy-adapter";
import {
  findNakshatraBoundaries,
  findSolarSiderealIngress,
  getLahiriAyanamsa,
  getSiderealMoonLongitude,
  getSiderealNakshatraAt,
  getSiderealSunLongitude,
} from "@/lib/calendar/lahiri-ayanamsa";

const OBSERVERS = {
  hyderabad: {
    name: "Hyderabad",
    latitude: 17.385,
    longitude: 78.4867,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  chennai: {
    name: "Chennai",
    latitude: 13.0827,
    longitude: 80.2707,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  vrindavan: {
    name: "Vrindavan",
    latitude: 27.5806,
    longitude: 77.7006,
    elevationMeters: 0,
    timezone: "Asia/Kolkata",
  },
  newYork: {
    name: "New York",
    latitude: 40.7128,
    longitude: -74.006,
    elevationMeters: 0,
    timezone: "America/New_York",
  },
} satisfies Record<string, GeographicObserver & { name: string }>;

function diffMinutes(actual: Date, referenceIso: string): number {
  const ref = new Date(referenceIso);
  return (actual.getTime() - ref.getTime()) / 60000;
}

describe("SMARAN — Astronomy Adapter & Time-Dependent Lahiri Ayanamsa Validation", () => {
  it("documents coordinate reference frames and corrections explicitly", () => {
    const fixed = new Date("2026-06-21T06:00:00Z");
    const sunApparent = getSunPosition(fixed);
    const sunJ2000 = getSunGeometricJ2000Position(fixed);
    const moon = getMoonPosition(fixed);

    expect(sunApparent.frame).toBe("apparent_ecliptic_true_equinox_of_date");
    expect(sunApparent.corrections).toContain("stellar_aberration");
    expect(sunJ2000.frame).toBe("geometric_ecliptic_j2000");
    expect(sunJ2000.corrections).toHaveLength(0);
    expect(moon.frame).toBe("apparent_ecliptic_true_equinox_of_date");
    expect(sunApparent.elon).not.toBe(sunJ2000.elon);
  });

  it("uses time-dependent Lahiri Ayanamsa rather than a fixed J2000 constant", () => {
    const a2000 = getLahiriAyanamsa(new Date("2000-01-01T12:00:00Z"));
    const a2026 = getLahiriAyanamsa(new Date("2026-01-14T09:43:00Z"));
    const a2050 = getLahiriAyanamsa(new Date("2050-01-01T12:00:00Z"));

    expect(a2000.trueAyanamsaDeg).toBeCloseTo(23.85709, 4);
    expect(a2026.meanAyanamsaDeg).toBeGreaterThan(a2000.meanAyanamsaDeg + 0.35);
    expect(a2050.meanAyanamsaDeg).toBeGreaterThan(a2026.meanAyanamsaDeg + 0.32);
    expect(a2026.trueAyanamsaDeg).not.toBe(a2026.meanAyanamsaDeg);
  });

  it("matches USNO / Timeanddate New Moon & Full Moon instants within 1.5 minutes", () => {
    const janNewMoon = searchMoonPhase(0, new Date("2026-01-18T00:00:00Z"), 3)!;
    const marFullMoon = searchMoonPhase(180, new Date("2026-03-02T00:00:00Z"), 3)!;

    expect(janNewMoon).not.toBeNull();
    expect(marFullMoon).not.toBeNull();
    // Reference: USNO / Timeanddate 2026-01-18T19:52Z, 2026-03-03T11:38Z (rounded to minute)
    expect(Math.abs(diffMinutes(janNewMoon, "2026-01-18T19:52:00Z"))).toBeLessThan(1.5);
    expect(Math.abs(diffMinutes(marFullMoon, "2026-03-03T11:38:00Z"))).toBeLessThan(1.5);
  });

  it("validates local sunrise and sunset across Hyderabad, Chennai, Vrindavan, and New York", () => {
    const cases = [
      {
        observer: OBSERVERS.hyderabad,
        date: "2026-01-15",
        refRise: "2026-01-15T06:49:00+05:30",
        refSet: "2026-01-15T18:01:00+05:30",
        source: "Timeanddate / Vedangam (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.hyderabad,
        date: "2026-06-21",
        refRise: "2026-06-21T05:43:00+05:30",
        refSet: "2026-06-21T18:55:00+05:30",
        source: "Timeanddate / Vedangam (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.chennai,
        date: "2026-01-15",
        refRise: "2026-01-15T06:35:00+05:30",
        refSet: "2026-01-15T18:01:00+05:30",
        source: "Timeanddate (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.chennai,
        date: "2026-06-21",
        refRise: "2026-06-21T05:44:00+05:30",
        refSet: "2026-06-21T18:38:00+05:30",
        source: "Timeanddate / DrikPanchang (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.vrindavan,
        date: "2026-01-15",
        refRise: "2026-01-15T07:11:00+05:30",
        refSet: "2026-01-15T17:46:00+05:30",
        source: "sunrisesunsettime.org / DrikPanchang (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.vrindavan,
        date: "2026-06-21",
        refRise: "2026-06-21T05:24:00+05:30",
        refSet: "2026-06-21T19:17:00+05:30",
        source: "DrikPanchang / WeatherSpark (IST, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.newYork,
        date: "2026-01-15",
        refRise: "2026-01-15T07:18:00-05:00",
        refSet: "2026-01-15T16:51:00-05:00",
        source: "Timeanddate (EST UTC-5, upper-limb refraction)",
      },
      {
        observer: OBSERVERS.newYork,
        date: "2026-06-21",
        refRise: "2026-06-21T05:25:00-04:00",
        refSet: "2026-06-21T20:31:00-04:00",
        source: "Timeanddate (EDT UTC-4 DST, upper-limb refraction)",
      },
    ];

    for (const c of cases) {
      const res = getLocalSunriseSunset(c.date, c.observer);
      expect(res.sunrise, `${c.observer.name} ${c.date} sunrise`).not.toBeNull();
      expect(res.sunset, `${c.observer.name} ${c.date} sunset`).not.toBeNull();
      expect(res.convention.solarLimb).toBe("upper_limb");
      expect(res.convention.searchAnchor).toBe("local_civil_midnight_iana");

      const riseDeltaMin = Math.abs(diffMinutes(res.sunrise!, c.refRise));
      const setDeltaMin = Math.abs(diffMinutes(res.sunset!, c.refSet));

      expect(riseDeltaMin, `${c.observer.name} ${c.date} sunrise vs ${c.source}`).toBeLessThan(2.5);
      expect(setDeltaMin, `${c.observer.name} ${c.date} sunset vs ${c.source}`).toBeLessThan(2.5);
    }
  });

  it("validates solar sidereal ingress (Makara & Mesha Sankranti 2026) with documented delta", () => {
    const makara = findSolarSiderealIngress(270, new Date("2026-01-14T09:00:00Z"))!;
    const mesha = findSolarSiderealIngress(0, new Date("2026-04-14T04:00:00Z"))!;

    expect(makara).not.toBeNull();
    expect(mesha).not.toBeNull();

    // Check sidereal Sun longitude at ingress is within 0.001 deg of target
    expect(Math.abs(getSiderealSunLongitude(makara) - 270)).toBeLessThan(0.001);
    const meshaLon = getSiderealSunLongitude(mesha);
    expect(Math.min(meshaLon, 360 - meshaLon)).toBeLessThan(0.001);

    // Reference: DrikPanchang (Chitra Paksha / Lahiri) 2026-01-14 15:13 IST, 2026-04-14 09:39 IST
    const makaraDelta = Math.abs(diffMinutes(makara, "2026-01-14T15:13:00+05:30"));
    const meshaDelta = Math.abs(diffMinutes(mesha, "2026-04-14T09:39:00+05:30"));
    expect(makaraDelta).toBeLessThan(1.5);
    expect(meshaDelta).toBeLessThan(1.5);
  });

  it("validates lunar sidereal longitude and Rohini Nakshatra boundaries (Sep 4, 2026)", () => {
    // Rohini is Nakshatra index 4 (40 deg to 53 deg 20 min)
    const rohini = findNakshatraBoundaries(4, new Date("2026-09-04T06:00:00Z"))!;
    expect(rohini).not.toBeNull();

    const midInstant = new Date((rohini.start.getTime() + rohini.end.getTime()) / 2);
    const midLon = getSiderealMoonLongitude(midInstant);
    const nak = getSiderealNakshatraAt(midInstant);

    expect(midLon).toBeGreaterThan(40);
    expect(midLon).toBeLessThan(53.3334);
    expect(nak.index1to27).toBe(4);
    expect(nak.name).toBe("Rohini");

    // Reference: DrikPanchang New Delhi Sep 4, 2026 -> 00:29 IST to 23:04 IST
    expect(Math.abs(diffMinutes(rohini.start, "2026-09-04T00:29:00+05:30"))).toBeLessThan(2);
    expect(Math.abs(diffMinutes(rohini.end, "2026-09-04T23:04:00+05:30"))).toBeLessThan(2);
  });

  it("validates astronomical Tithi boundaries separately from festival/fasting rules", () => {
    // Shukla Ekadashi = Tithi 11 (120..132 deg) in June 2026
    const shukla11 = findTithiBoundaries(11, new Date("2026-06-25T06:00:00Z"))!;
    expect(shukla11).not.toBeNull();
    // Reference: DrikPanchang 2026-06-24 18:12 IST to 2026-06-25 20:09 IST
    expect(Math.abs(diffMinutes(shukla11.start, "2026-06-24T18:12:00+05:30"))).toBeLessThan(1.5);
    expect(Math.abs(diffMinutes(shukla11.end, "2026-06-25T20:09:00+05:30"))).toBeLessThan(1.5);

    const midShukla11 = new Date((shukla11.start.getTime() + shukla11.end.getTime()) / 2);
    const tithi = getAstronomicalTithiAt(midShukla11);
    expect(tithi.tithiIndex1to30).toBe(11);
    expect(tithi.tithiNumber).toBe(11);
    expect(tithi.paksha).toBe("shukla");

    // Krishna Ashtami = Tithi 23 (264..276 deg) in Sep 2026
    const krishna8 = findTithiBoundaries(23, new Date("2026-09-04T06:00:00Z"))!;
    expect(krishna8).not.toBeNull();
    // Reference: DrikPanchang 2026-09-04 02:25 IST to 2026-09-05 00:13 IST
    expect(Math.abs(diffMinutes(krishna8.start, "2026-09-04T02:25:00+05:30"))).toBeLessThan(1.5);
    expect(Math.abs(diffMinutes(krishna8.end, "2026-09-05T00:13:00+05:30"))).toBeLessThan(1.5);
  });
});
