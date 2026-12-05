/**
 * SMARAN Independent Astronomical Engine — Vedic Month Foundation
 *
 * Purely astronomical implementation of:
 * - Amanta lunar month identification (New Moon to New Moon)
 * - Purnimanta lunar month identification (Full Moon to Full Moon)
 * - Adhika Masa detection (0 solar Sankrantis inside a synodic lunar month)
 * - Kshaya Masa detection (2 solar Sankrantis inside a synodic lunar month;
 *   explicitly flagged without inventing ambiguous regional dual-naming)
 * - Solar Sankranti boundaries (sidereal Rashi 0..11 ingress)
 *
 * NEVER derives Vedic months from Gregorian month numbers.
 */

import {
  computeLocalSunriseSunset,
  localCivilMidnightToUtc,
  type GeodeticObserver,
} from "./local-sky";
import {
  findSolarSankrantiInstant,
  getSiderealSunLonAt,
  getTithiAt,
  searchLunarPhaseInstant,
} from "./panchang-elements";

export const VEDIC_LUNAR_MONTHS = [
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

export const SIDEREAL_RASHIS = [
  { index: 0, name: "Mesha", tamilName: "Chithirai" },
  { index: 1, name: "Vrishabha", tamilName: "Vaikasi" },
  { index: 2, name: "Mithuna", tamilName: "Aani" },
  { index: 3, name: "Karkata", tamilName: "Aadi" },
  { index: 4, name: "Simha", tamilName: "Aavani" },
  { index: 5, name: "Kanya", tamilName: "Purattasi" },
  { index: 6, name: "Tula", tamilName: "Aippasi" },
  { index: 7, name: "Vrishchika", tamilName: "Karthigai" },
  { index: 8, name: "Dhanu", tamilName: "Margazhi" },
  { index: 9, name: "Makara", tamilName: "Thai" },
  { index: 10, name: "Kumbha", tamilName: "Maasi" },
  { index: 11, name: "Meena", tamilName: "Panguni" },
] as const;

export interface VedicLunarMonth {
  index: number; // 0..11
  name: string;
  vaishnavaName: string;
  devanagari: string;
  deity: string;
  isAdhika: boolean;
  isKshaya: boolean;
  kshayaSkippedMonth?: string;
}

export interface VedicMonthResult {
  date: string;
  timezone: string;
  anchorInstantUtc: Date;
  synodicMonth: {
    prevNewMoonUtc: Date;
    nextNewMoonUtc: Date;
    sankrantiCount: number;
  };
  amanta: VedicLunarMonth;
  purnimanta: VedicLunarMonth;
  solarRashi: {
    index: number;
    name: string;
    tamilName: string;
    siderealSunLonDeg: number;
    sankrantiOnDay?: {
      rashiIndex: number;
      rashiName: string;
      instantUtc: Date;
    };
  };
}

function addDaysIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function computeVedicMonths(
  dateStr: string,
  observer: GeodeticObserver
): VedicMonthResult {
  const sky = computeLocalSunriseSunset(dateStr, observer);
  const civilStartUtc = sky.localMidnightUtc;
  const civilEndUtc = localCivilMidnightToUtc(
    addDaysIso(dateStr, 1),
    observer.timezone
  );
  const anchorInstantUtc = sky.sunrise ?? sky.solarTransitUtc;

  const prevNewMoonUtc = searchLunarPhaseInstant(0, anchorInstantUtc, -35);
  const nextNewMoonUtc = searchLunarPhaseInstant(0, anchorInstantUtc, 35);
  if (!prevNewMoonUtc || !nextNewMoonUtc) {
    throw new Error(`Unable to bracket synodic month around ${dateStr}`);
  }

  const rashiAtPrevNm = Math.floor(getSiderealSunLonAt(prevNewMoonUtc) / 30) % 12;
  const rashiAtNextNm = Math.floor(getSiderealSunLonAt(nextNewMoonUtc) / 30) % 12;
  const sankrantiCount = (rashiAtNextNm - rashiAtPrevNm + 12) % 12;

  const isAdhika = sankrantiCount === 0;
  const isKshaya = sankrantiCount >= 2;
  const kshayaSkippedMonth = isKshaya
    ? VEDIC_LUNAR_MONTHS[(rashiAtPrevNm + 1) % 12]!.name
    : undefined;

  // Amanta lunar month index:
  // - Regular (1 Sankranti): named for the Rashi entered (rashiAtNextNm).
  // - Adhika (0 Sankrantis): named for the upcoming regular Rashi ((rashiAtPrevNm + 1) % 12).
  // - Kshaya (2 Sankrantis): primary index is rashiAtNextNm with skipped month explicitly flagged.
  const amantaIndex = isAdhika ? (rashiAtPrevNm + 1) % 12 : rashiAtNextNm;
  const amantaMeta = VEDIC_LUNAR_MONTHS[amantaIndex]!;

  const amanta: VedicLunarMonth = {
    index: amantaMeta.index,
    name: isAdhika ? `Adhika ${amantaMeta.name}` : amantaMeta.name,
    vaishnavaName: isAdhika
      ? `Purushottama (${amantaMeta.vaishnavaName})`
      : amantaMeta.vaishnavaName,
    devanagari: isAdhika ? `अधिक ${amantaMeta.devanagari}` : amantaMeta.devanagari,
    deity: isAdhika ? "Lord Purushottama" : amantaMeta.deity,
    isAdhika,
    isKshaya,
    kshayaSkippedMonth,
  };

  // Purnimanta lunar month:
  // - Shukla Paksha matches Amanta.
  // - Krishna Paksha of an Adhika Masa remains Adhika in Purnimanta.
  // - Regular Krishna Paksha belongs to the next lunar month ((amantaIndex + 1) % 12).
  const tithi = getTithiAt(anchorInstantUtc);
  let purnimantaIndex = amantaIndex;
  let purnimantaAdhika = isAdhika;
  if (tithi.paksha === "krishna" && !isAdhika) {
    purnimantaIndex = (amantaIndex + 1) % 12;
    purnimantaAdhika = false;
  }
  const purnMeta = VEDIC_LUNAR_MONTHS[purnimantaIndex]!;
  const purnimanta: VedicLunarMonth = {
    index: purnMeta.index,
    name: purnimantaAdhika ? `Adhika ${purnMeta.name}` : purnMeta.name,
    vaishnavaName: purnimantaAdhika
      ? `Purushottama (${purnMeta.vaishnavaName})`
      : purnMeta.vaishnavaName,
    devanagari: purnimantaAdhika ? `अधिक ${purnMeta.devanagari}` : purnMeta.devanagari,
    deity: purnimantaAdhika ? "Lord Purushottama" : purnMeta.deity,
    isAdhika: purnimantaAdhika,
    isKshaya,
    kshayaSkippedMonth,
  };

  // Solar Rashi & Sankranti detection (evaluated at sunset when available)
  const solarEvalUtc = sky.sunset ?? anchorInstantUtc;
  const siderealSunLonDeg = getSiderealSunLonAt(solarEvalUtc);
  const rashiIndex = Math.floor(siderealSunLonDeg / 30) % 12;
  const rashiMeta = SIDEREAL_RASHIS[rashiIndex]!;

  const rashiStart = Math.floor(getSiderealSunLonAt(civilStartUtc) / 30) % 12;
  const rashiEnd = Math.floor(getSiderealSunLonAt(civilEndUtc) / 30) % 12;
  let sankrantiOnDay: VedicMonthResult["solarRashi"]["sankrantiOnDay"] = undefined;

  if (rashiStart !== rashiEnd) {
    const enteredRashi = rashiEnd;
    const ingress = findSolarSankrantiInstant(enteredRashi * 30, anchorInstantUtc);
    if (
      ingress &&
      ingress.getTime() >= civilStartUtc.getTime() &&
      ingress.getTime() < civilEndUtc.getTime()
    ) {
      sankrantiOnDay = {
        rashiIndex: enteredRashi,
        rashiName: SIDEREAL_RASHIS[enteredRashi]!.name,
        instantUtc: ingress,
      };
    }
  }

  return {
    date: dateStr,
    timezone: observer.timezone,
    anchorInstantUtc,
    synodicMonth: {
      prevNewMoonUtc,
      nextNewMoonUtc,
      sankrantiCount,
    },
    amanta,
    purnimanta,
    solarRashi: {
      index: rashiMeta.index,
      name: rashiMeta.name,
      tamilName: rashiMeta.tamilName,
      siderealSunLonDeg,
      sankrantiOnDay,
    },
  };
}
