/**
 * SMARAN — Festival & Observance Resolver + Presentation Contract (Gate 5)
 *
 * Connects:
 * 1. Astronomical Panchang (`computeLocalPanchangDay`, `computeVedicMonths`)
 * 2. Regional Calendar System (`amanta`, `purnimanta`, `tamil_solar`)
 * 3. Religious Observance Profiles (`gaudiya_vaishnava`, `iskcon`, `vaishnava_general`, `smarta`, `generic_panchang`)
 * 4. Ekadashi Observance Engine (`evaluateEkadashiObservance`)
 * 5. Dynamic Festival Catalog (`MAJOR_FESTIVAL_CATALOG`)
 *
 * Preserves `CalendarDay` compatibility without modifying UI or production `/api/calendar`.
 */

import type {
  RegionalCalendarSystem,
  ReligiousTradition,
} from "../smaran-astronomy/calendar-adapter-contract";
import {
  computeLocalPanchangDay,
  type LocalPanchangDayResult,
} from "../smaran-astronomy/local-panchang-day";
import { validateObserver, type GeodeticObserver } from "../smaran-astronomy/local-sky";
import { getNakshatraAt, getTithiAt } from "../smaran-astronomy/panchang-elements";
import { computeVedicMonths, type VedicMonthResult } from "../smaran-astronomy/vedic-months";
import {
  evaluateEkadashiObservance,
  type EkadashiObservanceDecision,
} from "./ekadashi-observance-engine";
import {
  ADHIKA_EKADASHI_NAMES,
  EKADASHI_NAME_BY_AMANTA_MONTH,
  MAJOR_FESTIVAL_CATALOG,
  type FestivalRuleDefinition,
} from "./festival-catalog";
import type { CalendarDay, FastingType, Paksha, VaishnavaFestival } from "./types";

export interface ResolvedFestivalMatch {
  definition: FestivalRuleDefinition;
  evaluationInstantUtc: Date;
  matchedNakshatraEnhancer: boolean;
  traditionFastingType: FastingType;
}

export interface ResolvedCalendarDayBundle {
  dateStr: string;
  observer: Required<GeodeticObserver>;
  regionalCalendarSystem: RegionalCalendarSystem;
  religiousTradition: ReligiousTradition;
  /** Pure astronomical Panchang & Vedic month data (never mutated by tradition). */
  panchangDay: LocalPanchangDayResult;
  vedicMonths: VedicMonthResult;
  /** Religious observance outputs (strictly separate from astronomical fields). */
  ekadashiDecision: EkadashiObservanceDecision;
  matchedFestivals: ResolvedFestivalMatch[];
}

function getEvaluationInstantForRule(
  rule: FestivalRuleDefinition,
  panchangDay: LocalPanchangDayResult,
  tradition: ReligiousTradition
): Date | null {
  const sunrise = panchangDay.sunriseUtc;
  const sunset = panchangDay.sunsetUtc;

  // Janmashtami: Smarta prioritizes Nishitha (midnight) Ashtami;
  // Vaishnava traditions prioritize Shuddha Udaya (sunrise) Ashtami.
  if (
    rule.id === "janmashtami" &&
    (tradition === "gaudiya_vaishnava" ||
      tradition === "iskcon" ||
      tradition === "vaishnava_general")
  ) {
    return sunrise ?? panchangDay.anchorInstantUtc;
  }

  switch (rule.timingRule) {
    case "udaya_sunrise":
      return sunrise ?? panchangDay.anchorInstantUtc;
    case "madhyahna_midday":
      if (sunrise && sunset) {
        return new Date((sunrise.getTime() + sunset.getTime()) / 2);
      }
      return panchangDay.anchorInstantUtc;
    case "sayahna_pradosha_sunset":
      return sunset ?? panchangDay.anchorInstantUtc;
    case "nishitha_midnight":
      if (sunset) {
        // Local astronomical midnight (~6 hours after sunset, or midpoint to next sunrise)
        return new Date(sunset.getTime() + 6 * 3600_000);
      }
      return panchangDay.anchorInstantUtc;
    default:
      return panchangDay.anchorInstantUtc;
  }
}

export function resolveFestivalsAndObservancesForDay(params: {
  dateStr: string;
  observer: GeodeticObserver;
  regionalCalendarSystem: RegionalCalendarSystem;
  religiousTradition: ReligiousTradition;
}): ResolvedCalendarDayBundle {
  const validatedObserver = validateObserver(params.observer);
  const panchangDay = computeLocalPanchangDay(params.dateStr, validatedObserver);
  const vedicMonths = computeVedicMonths(params.dateStr, validatedObserver);

  const ekadashiDecision = evaluateEkadashiObservance({
    dateStr: params.dateStr,
    observer: validatedObserver,
    regionalCalendarSystem: params.regionalCalendarSystem,
    tradition: params.religiousTradition,
  });

  const matchedFestivals: ResolvedFestivalMatch[] = [];

  for (const rule of MAJOR_FESTIVAL_CATALOG) {
    if (!rule.applicableTraditions.includes(params.religiousTradition)) continue;
    if (!rule.applicableRegionalSystems.includes(params.regionalCalendarSystem)) continue;
    if (rule.requiresAdhikaMasa !== vedicMonths.amanta.isAdhika) continue;
    if (
      rule.amantaMonthIndex !== null &&
      vedicMonths.amanta.index !== rule.amantaMonthIndex
    ) {
      continue;
    }

    const evalUtc = getEvaluationInstantForRule(
      rule,
      panchangDay,
      params.religiousTradition
    );
    if (!evalUtc) continue;

    const tithiAtEval = getTithiAt(evalUtc);
    if (
      tithiAtEval.paksha !== rule.paksha ||
      tithiAtEval.tithiNumber !== rule.tithiNumber
    ) {
      continue;
    }

    const nakAtEval = getNakshatraAt(evalUtc);
    const matchedNakshatraEnhancer = rule.optionalNakshatraEnhancer
      ? nakAtEval.name === rule.optionalNakshatraEnhancer
      : false;

    matchedFestivals.push({
      definition: rule,
      evaluationInstantUtc: evalUtc,
      matchedNakshatraEnhancer,
      traditionFastingType:
        params.religiousTradition === "generic_panchang" ? "none" : rule.fastingType,
    });
  }

  return {
    dateStr: params.dateStr,
    observer: validatedObserver,
    regionalCalendarSystem: params.regionalCalendarSystem,
    religiousTradition: params.religiousTradition,
    panchangDay,
    vedicMonths,
    ekadashiDecision,
    matchedFestivals,
  };
}

/**
 * Presentation Contract: Maps a `ResolvedCalendarDayBundle` into the existing
 * `CalendarDay` shape consumed by SMARAN Calendar UI components.
 */
export function mapResolvedDayToCalendarDay(
  bundle: ResolvedCalendarDayBundle,
  flags: {
    dayOfMonth: number;
    dayOfWeek: number;
    isCurrentMonth: boolean;
    isToday: boolean;
  }
): CalendarDay {
  const { panchangDay, vedicMonths, ekadashiDecision, matchedFestivals } = bundle;
  const tithi = panchangDay.tithiAtSunrise;
  const paksha: Paksha = tithi.paksha;

  const monthMeta =
    bundle.regionalCalendarSystem === "purnimanta"
      ? {
          vedicMonth: vedicMonths.purnimanta.vaishnavaName,
          vedicMonthDevanagari: vedicMonths.purnimanta.devanagari,
          presidingDeity: vedicMonths.purnimanta.deity,
        }
      : bundle.regionalCalendarSystem === "tamil_solar"
        ? {
            vedicMonth: `${vedicMonths.solarRashi.tamilName} (${vedicMonths.solarRashi.name})`,
            vedicMonthDevanagari: vedicMonths.solarRashi.name,
            presidingDeity: vedicMonths.amanta.deity,
          }
        : {
            vedicMonth: vedicMonths.amanta.vaishnavaName,
            vedicMonthDevanagari: vedicMonths.amanta.devanagari,
            presidingDeity: vedicMonths.amanta.deity,
          };

  const festivals: VaishnavaFestival[] = matchedFestivals.map((m) => ({
    id: `${m.definition.id}-${bundle.dateStr}`,
    title: m.definition.translations.en.title,
    devanagari: m.definition.translations.en.devanagari,
    category: m.definition.category,
    fastingType: m.traditionFastingType,
    description: m.definition.translations.en.description,
  }));

  let fastingType: FastingType = "none";
  for (const f of festivals) {
    if (f.fastingType !== "none") {
      fastingType = f.fastingType;
    }
  }

  let paranaTime: string | undefined;
  if (ekadashiDecision.isEkadashiFastingDay) {
    const ekMeta = vedicMonths.amanta.isAdhika
      ? ADHIKA_EKADASHI_NAMES[paksha]
      : EKADASHI_NAME_BY_AMANTA_MONTH[vedicMonths.amanta.index]![paksha];

    paranaTime =
      ekadashiDecision.parana.windowStartLocal && ekadashiDecision.parana.windowEndLocal
        ? `${ekadashiDecision.parana.windowStartLocal} – ${ekadashiDecision.parana.windowEndLocal}`
        : undefined;

    festivals.push({
      id: `${ekMeta.id}-${bundle.dateStr}`,
      title: ekadashiDecision.isMahadvadashi
        ? `${ekMeta.title} (${ekadashiDecision.mahadvadashiType} Mahadvadashi)`
        : ekMeta.title,
      devanagari: ekMeta.devanagari,
      category: "ekadashi",
      fastingType: "ekadashi",
      paranaTime,
      description: ekadashiDecision.explanation,
    });
    fastingType = "ekadashi";
  }

  return {
    date: bundle.dateStr,
    dayOfMonth: flags.dayOfMonth,
    dayOfWeek: flags.dayOfWeek,
    isCurrentMonth: flags.isCurrentMonth,
    isToday: flags.isToday,
    tithiNumber: tithi.tithiNumber,
    tithiName: tithi.name,
    tithiDevanagari: tithi.devanagari,
    paksha,
    vedicMonth: monthMeta.vedicMonth,
    vedicMonthDevanagari: monthMeta.vedicMonthDevanagari,
    presidingDeity: monthMeta.presidingDeity,
    festivals,
    isEkadashi: ekadashiDecision.isEkadashiFastingDay,
    isMajorFestival: festivals.some(
      (f) => f.category === "appearance" || f.category === "festival"
    ),
    fastingType,
    paranaTime,
  };
}
