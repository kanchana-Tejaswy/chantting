/**
 * SMARAN (स्मरण) — Vedic Month Systems (Amanta, Purnimanta, Tamil Solar)
 *
 * Computes Vedic lunar and solar months purely from astronomical sidereal
 * solar Sankrantis and synodic lunar phases (New Moon / Full Moon).
 * NEVER derives Vedic months from Gregorian month numbers.
 *
 * Supports:
 * - Amanta lunar month system (New Moon to New Moon; Telangana/AP/Karnataka/Maharashtra)
 * - Purnimanta lunar month system (Full Moon to Full Moon; North India/Gaudiya)
 * - Tamil Solar month system (Sidereal Rashi ingress; Tamil Nadu)
 * - Adhika Masa (zero Sankrantis in a synodic lunar month)
 * - Kshaya Masa (two Sankrantis in a synodic lunar month)
 */

import {
  getAstronomicalTithiAt,
  getLocalSunriseSunset,
  localCivilMidnightToUtc,
  searchMoonPhase,
  type GeographicObserver,
} from "./astronomy-adapter";
import {
  findSolarSiderealIngress,
  getSiderealSunLongitude,
} from "./lahiri-ayanamsa";

export const LUNAR_MONTH_NAMES = [
  { index: 0, name: "Chaitra", vaishnavaName: "Vishnu", devanagari: "चैत्र", deity: "Lord Vishnu" },
  { index: 1, name: "Vaishakha", vaishnavaName: "Madhusudana", devanagari: "वैशाख", deity: "Lord Madhusudana" },
  { index: 2, name: "Jyeshtha", vaishnavaName: "Trivikrama", devanagari: "ज्येष्ठ", deity: "Lord Trivikrama" },
  { index: 3, name: "Ashadha", vaishnavaName: "Vamana", devanagari: "आषाढ़", deity: "Lord Vamana" },
  { index: 4, name: "Shravana", vaishnavaName: "Shridhara", devanagari: "श्रावण", deity: "Lord Shridhara" },
  { index: 5, name: "Bhadrapada", vaishnavaName: "Hrishikesha", devanagari: "भाद्रपद", deity: "Lord Hrishikesha" },
  { index: 6, name: "Ashvina", vaishnavaName: "Padmanabha", devanagari: "अश्विन", deity: "Lord Padmanabha" },
  { index: 7, name: "Kartika", vaishnavaName: "Damodara", devanagari: "कार्तिक", deity: "Lord Damodara" },
  { index: 8, name: "Margashirsha", vaishnavaName: "Keshava", devanagari: "मार्गशीर्ष", deity: "Lord Keshava" },
  { index: 9, name: "Pausha", vaishnavaName: "Narayana", devanagari: "पौष", deity: "Lord Narayana" },
  { index: 10, name: "Magha", vaishnavaName: "Madhava", devanagari: "माघ", deity: "Lord Madhava" },
  { index: 11, name: "Phalguna", vaishnavaName: "Govinda", devanagari: "फाल्गुन", deity: "Lord Govinda" },
] as const;

export const TAMIL_SOLAR_MONTHS = [
  { rashiIndex: 0, rashi: "Mesha", tamilName: "Chithirai", tamilScript: "சித்திரை" },
  { rashiIndex: 1, rashi: "Vrishabha", tamilName: "Vaikasi", tamilScript: "வைகாசி" },
  { rashiIndex: 2, rashi: "Mithuna", tamilName: "Aani", tamilScript: "ஆனி" },
  { rashiIndex: 3, rashi: "Karkata", tamilName: "Aadi", tamilScript: "ஆடி" },
  { rashiIndex: 4, rashi: "Simha", tamilName: "Aavani", tamilScript: "ஆவணி" },
  { rashiIndex: 5, rashi: "Kanya", tamilName: "Purattasi", tamilScript: "புரட்டாசி" },
  { rashiIndex: 6, rashi: "Tula", tamilName: "Aippasi", tamilScript: "ஐப்பசி" },
  { rashiIndex: 7, rashi: "Vrishchika", tamilName: "Karthigai", tamilScript: "கார்த்திகை" },
  { rashiIndex: 8, rashi: "Dhanu", tamilName: "Margazhi", tamilScript: "மார்கழி" },
  { rashiIndex: 9, rashi: "Makara", tamilName: "Thai", tamilScript: "தை" },
  { rashiIndex: 10, rashi: "Kumbha", tamilName: "Maasi", tamilScript: "மாசி" },
  { rashiIndex: 11, rashi: "Meena", tamilName: "Panguni", tamilScript: "பங்குனி" },
] as const;

export interface LunarMonthInfo {
  index: number; // 0..11
  name: string;
  vaishnavaName: string;
  devanagari: string;
  deity: string;
  isAdhika: boolean;
  isKshayaAdjacent: boolean;
  kshayaSkippedMonth?: string;
}

export interface TamilSolarMonthInfo {
  rashiIndex: number; // 0..11
  rashi: string;
  tamilName: string;
  tamilScript: string;
  siderealSunLonDeg: number;
  /** Exact Sankranti instant if a solar ingress occurs on this civil day. */
  sankrantiOnDay?: {
    rashiIndex: number;
    rashi: string;
    instant: Date;
  };
}

export interface VedicMonthSnapshot {
  date: string;
  anchorInstant: Date;
  synodicWindow: {
    prevNewMoon: Date;
    nextNewMoon: Date;
    sankrantiCount: number;
  };
  amanta: LunarMonthInfo;
  purnimanta: LunarMonthInfo;
  tamilSolar: TamilSolarMonthInfo;
}

function addDaysIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Computes Amanta, Purnimanta, and Tamil Solar months for a civil date
 * and geographic observer, anchored at local sunrise (with local sunset used
 * for Tamil solar Sankranti day-assignment per Tamil Panchangam convention).
 */
export function getVedicMonthsForDate(
  dateStr: string,
  observer: GeographicObserver
): VedicMonthSnapshot {
  const civilStart = localCivilMidnightToUtc(dateStr, observer.timezone);
  const civilEnd = localCivilMidnightToUtc(addDaysIso(dateStr, 1), observer.timezone);
  const sunRiseSet = getLocalSunriseSunset(dateStr, observer);

  const anchorInstant =
    sunRiseSet.sunrise ?? new Date((civilStart.getTime() + civilEnd.getTime()) / 2);

  // 1. Find enclosing New Moon window [prevNewMoon, nextNewMoon)
  const prevNewMoon = searchMoonPhase(0, anchorInstant, -35);
  const nextNewMoon = searchMoonPhase(0, anchorInstant, 35);
  if (!prevNewMoon || !nextNewMoon) {
    throw new Error(`Could not resolve enclosing New Moon window for ${dateStr}`);
  }

  const rashiAtPrevNm = Math.floor(getSiderealSunLongitude(prevNewMoon) / 30) % 12;
  const rashiAtNextNm = Math.floor(getSiderealSunLongitude(nextNewMoon) / 30) % 12;
  const sankrantiCount = (rashiAtNextNm - rashiAtPrevNm + 12) % 12;

  const isAdhika = sankrantiCount === 0;
  const isKshayaAdjacent = sankrantiCount >= 2;

  // In Amanta:
  // - Regular (1 Sankranti): named for the Rashi entered (rashiAtNextNm).
  // - Adhika (0 Sankrantis): takes the name of the upcoming regular month ((rashiAtPrevNm + 1) % 12).
  // - Kshaya-adjacent (2 Sankrantis): primary index is rashiAtNextNm, with skipped month recorded.
  const amantaIndex = isAdhika ? (rashiAtPrevNm + 1) % 12 : rashiAtNextNm;
  const amantaMeta = LUNAR_MONTH_NAMES[amantaIndex]!;
  const kshayaSkippedMonth = isKshayaAdjacent
    ? LUNAR_MONTH_NAMES[(rashiAtPrevNm + 1) % 12]!.name
    : undefined;

  const amanta: LunarMonthInfo = {
    index: amantaMeta.index,
    name: isAdhika ? `Adhika ${amantaMeta.name}` : amantaMeta.name,
    vaishnavaName: isAdhika
      ? `Purushottama (${amantaMeta.vaishnavaName})`
      : amantaMeta.vaishnavaName,
    devanagari: isAdhika ? `अधिक ${amantaMeta.devanagari}` : amantaMeta.devanagari,
    deity: isAdhika ? "Lord Purushottama" : amantaMeta.deity,
    isAdhika,
    isKshayaAdjacent,
    kshayaSkippedMonth,
  };

  // 2. Purnimanta month:
  // - Shukla Paksha matches Amanta.
  // - Krishna Paksha of an Adhika Masa remains Adhika in Purnimanta.
  // - Regular Krishna Paksha belongs to the next lunar month ((amantaIndex + 1) % 12).
  const tithi = getAstronomicalTithiAt(anchorInstant);
  let purnimantaIndex = amantaIndex;
  let purnimantaAdhika = isAdhika;

  if (tithi.paksha === "krishna" && !isAdhika) {
    purnimantaIndex = (amantaIndex + 1) % 12;
    purnimantaAdhika = false;
  }

  const purnMeta = LUNAR_MONTH_NAMES[purnimantaIndex]!;
  const purnimanta: LunarMonthInfo = {
    index: purnMeta.index,
    name: purnimantaAdhika ? `Adhika ${purnMeta.name}` : purnMeta.name,
    vaishnavaName: purnimantaAdhika
      ? `Purushottama (${purnMeta.vaishnavaName})`
      : purnMeta.vaishnavaName,
    devanagari: purnimantaAdhika ? `अधिक ${purnMeta.devanagari}` : purnMeta.devanagari,
    deity: purnimantaAdhika ? "Lord Purushottama" : purnMeta.deity,
    isAdhika: purnimantaAdhika,
    isKshayaAdjacent,
    kshayaSkippedMonth,
  };

  // 3. Tamil Solar month:
  // Evaluated at local sunset (standard Tamil Vakya/Drik convention: if Sankranti
  // occurs before sunset, the new solar month begins on that civil day).
  const tamilEvalInstant = sunRiseSet.sunset ?? anchorInstant;
  const siderealSunLonDeg = getSiderealSunLongitude(tamilEvalInstant);
  const tamilRashiIndex = Math.floor(siderealSunLonDeg / 30) % 12;
  const tamilMeta = TAMIL_SOLAR_MONTHS[tamilRashiIndex]!;

  // Check if a Sankranti occurs within [civilStart, civilEnd)
  const rashiAtStart = Math.floor(getSiderealSunLongitude(civilStart) / 30) % 12;
  const rashiAtEnd = Math.floor(getSiderealSunLongitude(civilEnd) / 30) % 12;
  let sankrantiOnDay: TamilSolarMonthInfo["sankrantiOnDay"] = undefined;

  if (rashiAtStart !== rashiAtEnd) {
    const enteredRashi = rashiAtEnd;
    const ingressInstant = findSolarSiderealIngress(enteredRashi * 30, anchorInstant);
    if (
      ingressInstant &&
      ingressInstant.getTime() >= civilStart.getTime() &&
      ingressInstant.getTime() < civilEnd.getTime()
    ) {
      sankrantiOnDay = {
        rashiIndex: enteredRashi,
        rashi: TAMIL_SOLAR_MONTHS[enteredRashi]!.rashi,
        instant: ingressInstant,
      };
    }
  }

  return {
    date: dateStr,
    anchorInstant,
    synodicWindow: {
      prevNewMoon,
      nextNewMoon,
      sankrantiCount,
    },
    amanta,
    purnimanta,
    tamilSolar: {
      rashiIndex: tamilMeta.rashiIndex,
      rashi: tamilMeta.rashi,
      tamilName: tamilMeta.tamilName,
      tamilScript: tamilMeta.tamilScript,
      siderealSunLonDeg,
      sankrantiOnDay,
    },
  };
}
