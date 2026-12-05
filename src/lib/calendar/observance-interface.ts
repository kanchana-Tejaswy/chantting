/**
 * SMARAN — Religious Observance Interface (Gate 2)
 *
 * STATUS: Typed interface & configuration boundary ONLY.
 * Does NOT implement unverified festival, Ekadashi Viddha, or Parana rules.
 *
 * Strictly separates 4 independent layers:
 * 1. Astronomical Panchang calculation (`LocalPanchangDayResult`)
 * 2. Regional calendar interpretation (`RegionalCalendarSystem`, `VedicMonthResult`)
 * 3. Religious observance decisions (`ObservanceDecision`, `EkadashiObservanceRule`)
 * 4. Festival presentation (`FestivalPresentationItem`)
 */

import type { LocalPanchangDayResult } from "../smaran-astronomy/local-panchang-day";
import type {
  RegionalCalendarSystem,
  ReligiousTradition,
} from "../smaran-astronomy/calendar-adapter-contract";
import type { VedicMonthResult } from "../smaran-astronomy/vedic-months";
import type { FastingType } from "./types";

export interface ObservanceTraditionConfig {
  tradition: ReligiousTradition;
  displayName: string;
  /** Arunodaya offset before local sunrise in minutes (typically 96 min = 4 ghatikas). */
  arunodayaOffsetMinutes: number;
  /** Whether Dashami-viddha at Arunodaya disqualifies Ekadashi on that civil day. */
  ekadashiViddhaRule: "arunodaya_shuddha_vaishnava" | "udaya_tithi_smarta" | "astronomical_only";
  /** Documented textual provenance for this tradition's rules. */
  provenance: string;
  /** Whether automated observance rules are verified for production use. */
  ruleStatus: "specification_only" | "verified_for_production";
}

export const DOCUMENTED_TRADITION_CONFIGS: Record<
  ReligiousTradition,
  ObservanceTraditionConfig
> = {
  gaudiya_vaishnava: {
    tradition: "gaudiya_vaishnava",
    displayName: "Gaudiya Vaishnava",
    arunodayaOffsetMinutes: 96,
    ekadashiViddhaRule: "arunodaya_shuddha_vaishnava",
    provenance: "Hari-bhakti-vilasa (Vilasas 12–13); Srila Sanatana Goswami",
    ruleStatus: "specification_only",
  },
  iskcon: {
    tradition: "iskcon",
    displayName: "ISKCON (Gaudiya Vaishnava)",
    arunodayaOffsetMinutes: 96,
    ekadashiViddhaRule: "arunodaya_shuddha_vaishnava",
    provenance: "Hari-bhakti-vilasa; ISKCON GBC Vaishnava Calendar conventions",
    ruleStatus: "specification_only",
  },
  vaishnava_general: {
    tradition: "vaishnava_general",
    displayName: "Vaishnava (General)",
    arunodayaOffsetMinutes: 96,
    ekadashiViddhaRule: "arunodaya_shuddha_vaishnava",
    provenance: "Hari-bhakti-vilasa / Puranic Viddha-shuddha Ekadashi convention",
    ruleStatus: "specification_only",
  },
  smarta: {
    tradition: "smarta",
    displayName: "Smarta",
    arunodayaOffsetMinutes: 0,
    ekadashiViddhaRule: "udaya_tithi_smarta",
    provenance: "Nirnaya Sindhu & Dharma Sindhu (Udaya Tithi convention)",
    ruleStatus: "specification_only",
  },
  generic_panchang: {
    tradition: "generic_panchang",
    displayName: "Astronomical Panchang Only",
    arunodayaOffsetMinutes: 0,
    ekadashiViddhaRule: "astronomical_only",
    provenance: "Pure astronomical Udaya Tithi (no sectarian fasting rules)",
    ruleStatus: "specification_only",
  },
};

export interface ParanaWindowSpec {
  paranaDate: string; // YYYY-MM-DD
  windowStartUtc: Date | null;
  windowEndUtc: Date | null;
  hariVasaraEndUtc: Date | null;
  status: "standard_dvadashi" | "gauna_after_dvadashi" | "specification_pending";
}

export interface ObservanceDecision {
  dateStr: string;
  tradition: ReligiousTradition;
  regionalCalendarSystem: RegionalCalendarSystem;
  observanceStatus: "specification_only" | "verified";
  isEkadashiFastingDay: boolean;
  isMahadvadashi: boolean;
  mahadvadashiType?: string;
  fastingType: FastingType;
  parana?: ParanaWindowSpec;
  provenanceNotes: string[];
}

export interface FestivalPresentationItem {
  id: string;
  title: string;
  devanagari: string;
  localeKey: string;
  description: string;
}

export interface ObservanceEvaluator {
  evaluateDay(input: {
    panchangDay: LocalPanchangDayResult;
    vedicMonths: VedicMonthResult;
    regionalCalendarSystem: RegionalCalendarSystem;
    tradition: ReligiousTradition;
  }): ObservanceDecision;
}
