/**
 * SMARAN Independent Astronomical Engine — Local Panchang Day
 *
 * Evaluates a local civil date at an explicit `(latitude, longitude, elevationMeters, timezone)`
 * using `local-sky.ts` and `panchang-elements.ts`.
 *
 * Requirements:
 * - Never uses host, server, or browser timezone implicitly.
 * - Preserves exact UTC instants internally (`Date`) alongside formatted local times.
 * - Handles DST transitions, local midnight boundaries, and polar fallbacks.
 * - Purely astronomical: contains NO Ekadashi, Parana, or festival observance rules.
 */

import {
  computeLocalSunriseSunset,
  localCivilMidnightToUtc,
  type DaylightStatus,
  type GeodeticObserver,
} from "./local-sky";
import {
  findElementTransitionsInWindow,
  getElongationAt,
  getKaranaAt,
  getNakshatraAt,
  getSiderealMoonLonAt,
  getSiderealSumAt,
  getTithiAt,
  getYogaAt,
  type ElementTransition,
  type KaranaElement,
  type NakshatraElement,
  type TithiElement,
  type YogaElement,
} from "./panchang-elements";

export const VARA_NAMES = [
  { index: 0, name: "Ravivara", english: "Sunday", devanagari: "रविवार" },
  { index: 1, name: "Somavara", english: "Monday", devanagari: "सोमवार" },
  { index: 2, name: "Mangalavara", english: "Tuesday", devanagari: "मंगलवार" },
  { index: 3, name: "Budhavara", english: "Wednesday", devanagari: "बुधवार" },
  { index: 4, name: "Guruvara", english: "Thursday", devanagari: "गुरुवार" },
  { index: 5, name: "Shukravara", english: "Friday", devanagari: "शुक्रवार" },
  { index: 6, name: "Shanivara", english: "Saturday", devanagari: "शनिवार" },
] as const;

export interface LocalFormattedTransition<T> {
  value: T;
  startUtc: Date;
  endUtc: Date;
  startLocal: string;
  endLocal: string;
}

export interface LocalPanchangDayResult {
  date: string; // YYYY-MM-DD in observer.timezone
  timezone: string;
  observer: GeodeticObserver;
  civilDayStartUtc: Date;
  civilDayEndUtc: Date;
  sunriseUtc: Date | null;
  sunsetUtc: Date | null;
  sunriseLocal: string | null;
  sunsetLocal: string | null;
  daylightStatus: DaylightStatus;
  /** Instant used for Udaya Panchang evaluation ("sunrise" or "solar_transit_fallback"). */
  anchorType: "sunrise" | "solar_transit_fallback";
  anchorInstantUtc: Date;
  vara: (typeof VARA_NAMES)[number];
  tithiAtSunrise: TithiElement;
  nakshatraAtSunrise: NakshatraElement;
  yogaAtSunrise: YogaElement;
  karanaAtSunrise: KaranaElement;
  tithisInCivilDay: LocalFormattedTransition<TithiElement>[];
  nakshatrasInCivilDay: LocalFormattedTransition<NakshatraElement>[];
  yogasInCivilDay: LocalFormattedTransition<YogaElement>[];
  karanasInCivilDay: LocalFormattedTransition<KaranaElement>[];
}

export function formatLocalDateTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function addDaysIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function attachLocalTimes<T>(
  items: ElementTransition<T>[],
  timezone: string
): LocalFormattedTransition<T>[] {
  return items.map((item) => ({
    value: item.value,
    startUtc: item.startUtc,
    endUtc: item.endUtc,
    startLocal: formatLocalDateTime(item.startUtc, timezone),
    endLocal: formatLocalDateTime(item.endUtc, timezone),
  }));
}

export function computeLocalPanchangDay(
  dateStr: string,
  observer: GeodeticObserver
): LocalPanchangDayResult {
  const sky = computeLocalSunriseSunset(dateStr, observer);
  const civilDayStartUtc = sky.localMidnightUtc;
  const civilDayEndUtc = localCivilMidnightToUtc(
    addDaysIso(dateStr, 1),
    observer.timezone
  );

  const anchorType = sky.sunrise ? "sunrise" : "solar_transit_fallback";
  const anchorInstantUtc = sky.sunrise ?? sky.solarTransitUtc;

  const [y, m, d] = dateStr.split("-").map(Number);
  const weekdayIdx = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  const vara = VARA_NAMES[weekdayIdx]!;

  const tithiAtSunrise = getTithiAt(anchorInstantUtc);
  const nakshatraAtSunrise = getNakshatraAt(anchorInstantUtc);
  const yogaAtSunrise = getYogaAt(anchorInstantUtc);
  const karanaAtSunrise = getKaranaAt(anchorInstantUtc);

  const tithisInCivilDay = attachLocalTimes(
    findElementTransitionsInWindow({
      angleDegFn: getElongationAt,
      totalSegments: 30,
      windowStartUtc: civilDayStartUtc,
      windowEndUtc: civilDayEndUtc,
      buildValue: getTithiAt,
    }),
    observer.timezone
  );

  const nakshatrasInCivilDay = attachLocalTimes(
    findElementTransitionsInWindow({
      angleDegFn: getSiderealMoonLonAt,
      totalSegments: 27,
      windowStartUtc: civilDayStartUtc,
      windowEndUtc: civilDayEndUtc,
      buildValue: getNakshatraAt,
    }),
    observer.timezone
  );

  const yogasInCivilDay = attachLocalTimes(
    findElementTransitionsInWindow({
      angleDegFn: getSiderealSumAt,
      totalSegments: 27,
      windowStartUtc: civilDayStartUtc,
      windowEndUtc: civilDayEndUtc,
      buildValue: getYogaAt,
    }),
    observer.timezone
  );

  const karanasInCivilDay = attachLocalTimes(
    findElementTransitionsInWindow({
      angleDegFn: getElongationAt,
      totalSegments: 60,
      windowStartUtc: civilDayStartUtc,
      windowEndUtc: civilDayEndUtc,
      buildValue: getKaranaAt,
    }),
    observer.timezone
  );

  return {
    date: dateStr,
    timezone: observer.timezone,
    observer: sky.observer,
    civilDayStartUtc,
    civilDayEndUtc,
    sunriseUtc: sky.sunrise,
    sunsetUtc: sky.sunset,
    sunriseLocal: sky.sunrise ? formatLocalDateTime(sky.sunrise, observer.timezone) : null,
    sunsetLocal: sky.sunset ? formatLocalDateTime(sky.sunset, observer.timezone) : null,
    daylightStatus: sky.daylightStatus,
    anchorType,
    anchorInstantUtc,
    vara,
    tithiAtSunrise,
    nakshatraAtSunrise,
    yogaAtSunrise,
    karanaAtSunrise,
    tithisInCivilDay,
    nakshatrasInCivilDay,
    yogasInCivilDay,
    karanasInCivilDay,
  };
}
