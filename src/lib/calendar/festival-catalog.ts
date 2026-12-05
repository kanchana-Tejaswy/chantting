/**
 * SMARAN — Dynamic Vedic Festival Catalog (Gate 5)
 *
 * Pure rule-based festival catalog. Contains ZERO hardcoded annual Gregorian dates.
 * Every festival is specified by Amanta lunar month index, Paksha, Tithi, timing rule,
 * applicable traditions, provenance, verification status, and known disagreements.
 */

import type {
  RegionalCalendarSystem,
  ReligiousTradition,
} from "../smaran-astronomy/calendar-adapter-contract";
import type { Paksha } from "../smaran-astronomy/panchang-elements";
import type { CalendarEventCategory, FastingType } from "./types";

export type FestivalTimingRule =
  | "udaya_sunrise"
  | "madhyahna_midday"
  | "sayahna_pradosha_sunset"
  | "nishitha_midnight"
  | "ekadashi_engine";

export type FestivalVerificationStatus =
  | "verified_astronomical_rule"
  | "verified_with_tradition_disagreements"
  | "specification_only";

export interface FestivalTranslationEntry {
  title: string;
  devanagari: string;
  description: string;
}

export interface FestivalRuleDefinition {
  id: string;
  category: CalendarEventCategory;
  translations: {
    en: FestivalTranslationEntry;
    hi?: FestivalTranslationEntry;
  };
  applicableTraditions: readonly ReligiousTradition[];
  applicableRegionalSystems: readonly RegionalCalendarSystem[];
  /** Amanta lunar month index (0=Chaitra .. 11=Phalguna). Null for Adhika-only Ekadashis. */
  amantaMonthIndex: number | null;
  requiresAdhikaMasa: boolean;
  paksha: Paksha;
  /** Tithi in Paksha (1..15). */
  tithiNumber: number;
  /** Optional Nakshatra condition (e.g. Rohini on Janmashtami). */
  optionalNakshatraEnhancer?: string;
  timingRule: FestivalTimingRule;
  /** Default fasting type when observed by an applicable tradition (none for generic_panchang). */
  fastingType: FastingType;
  provenance: string;
  verificationStatus: FestivalVerificationStatus;
  exceptionsAndDisagreements: string[];
}

export const MAJOR_FESTIVAL_CATALOG: readonly FestivalRuleDefinition[] = [
  {
    id: "rama_navami",
    category: "appearance",
    translations: {
      en: {
        title: "Sri Rama Navami",
        devanagari: "श्री राम नवमी",
        description: "Appearance day of Lord Sri Ramachandra.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 0, // Chaitra
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 9,
    timingRule: "madhyahna_midday",
    fastingType: "fast_till_noon",
    provenance: "Hari-bhakti-vilasa / Dharma Sindhu (Chaitra Shukla Navami at Madhyahna)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "Vaishnava calendars may reject Ashtami-viddha at sunrise; Smarta prioritizes Navami prevalence at Madhyahna.",
    ],
  },
  {
    id: "nrisimha_chaturdashi",
    category: "appearance",
    translations: {
      en: {
        title: "Sri Nrisimha Chaturdashi",
        devanagari: "श्री नृसिंह चतुर्दशी",
        description: "Appearance day of Lord Nrisimhadeva.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 1, // Vaishakha
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 14,
    timingRule: "sayahna_pradosha_sunset",
    fastingType: "fast_till_dusk",
    provenance: "Hari-bhakti-vilasa / Narasimha Purana (Vaishakha Shukla Chaturdashi at Sayahna/dusk)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "Trayodashi-viddha at sunrise vs Chaturdashi at Pradosha/dusk can cause 1-day splits across sampradayas.",
    ],
  },
  {
    id: "ratha_yatra",
    category: "festival",
    translations: {
      en: {
        title: "Sri Jagannatha Ratha Yatra",
        devanagari: "श्री जगन्नाथ रथ यात्रा",
        description: "Annual chariot festival of Lord Jagannatha, Baladeva, and Subhadra Devi.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 3, // Ashadha
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 2,
    timingRule: "udaya_sunrise",
    fastingType: "none",
    provenance: "Skanda Purana / Puri Temple Tradition (Ashadha Shukla Dvitiya at sunrise)",
    verificationStatus: "verified_astronomical_rule",
    exceptionsAndDisagreements: [
      "Puri local sunrise governs the canonical Jagannatha Puri procession; diaspora centers follow local sunrise.",
    ],
  },
  {
    id: "janmashtami",
    category: "appearance",
    translations: {
      en: {
        title: "Sri Krishna Janmashtami",
        devanagari: "श्री कृष्ण जन्माष्टमी",
        description: "Sacred midnight appearance of Lord Sri Krishna.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 4, // Shravana (Amanta) = Bhadrapada (Purnimanta)
    requiresAdhikaMasa: false,
    paksha: "krishna",
    tithiNumber: 8,
    optionalNakshatraEnhancer: "Rohini",
    timingRule: "nishitha_midnight",
    fastingType: "fast_till_midnight",
    provenance: "Hari-bhakti-vilasa (Vilasa 15) / Dharma Sindhu (Shravana-Amanta / Bhadrapada-Purnimanta Krishna Ashtami at Nishitha)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "Vaishnava traditions reject Saptami-viddha at sunrise (observing next day / Rohini-samyukta); Smarta observes Nishitha Ashtami even on Saptami-viddha.",
      "Tamil Solar regions also celebrate Gokulashtami / Sri Jayanti by Simha-masa Rohini.",
    ],
  },
  {
    id: "radhashtami",
    category: "appearance",
    translations: {
      en: {
        title: "Srimati Radhashtami",
        devanagari: "श्रीमती राधाष्टमी",
        description: "Sacred appearance day of Srimati Radharani.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 5, // Bhadrapada
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 8,
    timingRule: "madhyahna_midday",
    fastingType: "fast_till_noon",
    provenance: "Hari-bhakti-vilasa / Gaudiya Vaishnava calendar (Bhadrapada Shukla Ashtami)",
    verificationStatus: "verified_astronomical_rule",
    exceptionsAndDisagreements: [
      "Saptami-viddha at sunrise may shift Vaishnava observance when Ashtami begins after sunrise.",
    ],
  },
  {
    id: "diwali",
    category: "festival",
    translations: {
      en: {
        title: "Deepavali (Diwali)",
        devanagari: "दीपावली",
        description: "Festival of lamps celebrating Lord Rama's return to Ayodhya.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 6, // Ashvina (Amanta) = Kartika (Purnimanta)
    requiresAdhikaMasa: false,
    paksha: "krishna",
    tithiNumber: 15, // Amavasya
    timingRule: "sayahna_pradosha_sunset",
    fastingType: "none",
    provenance: "Dharma Sindhu / Nirnaya Sindhu (Ashvina-Amanta / Kartika-Purnimanta Amavasya at Pradosha)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "North/West India observe Lakshmi Puja on Pradosha Amavasya; Tamil Nadu/South India observe Deepavali on Naraka Chaturdashi morning (Krishna 14).",
    ],
  },
  {
    id: "govardhan_puja",
    category: "festival",
    translations: {
      en: {
        title: "Govardhan Puja & Annakuta",
        devanagari: "गोवर्धन पूजा",
        description: "Worship of Sri Giriraja Govardhana on Kartika Shukla Pratipat.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 7, // Kartika
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 1,
    timingRule: "udaya_sunrise",
    fastingType: "none",
    provenance: "Garga Samhita / Hari-bhakti-vilasa (Kartika Shukla Pratipat at sunrise)",
    verificationStatus: "verified_astronomical_rule",
    exceptionsAndDisagreements: [
      "If Amavasya extends past sunrise, Govardhan Puja shifts to the next sunrise where Pratipat prevails.",
    ],
  },
  {
    id: "gaura_purnima",
    category: "appearance",
    translations: {
      en: {
        title: "Sri Gaura Purnima",
        devanagari: "श्री गौर पूर्णिमा",
        description: "Appearance day of Sri Chaitanya Mahaprabhu.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 11, // Phalguna
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 15,
    timingRule: "udaya_sunrise",
    fastingType: "fast_till_moonrise",
    provenance: "Chaitanya Charitamrita / Gaudiya Vaishnava Panchang (Phalguna Shukla Purnima at sunrise)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "Some Panchangs anchor to Udaya Purnima while Gaudiya mathas anchor to Pradosha/moonrise Purnima.",
    ],
  },
  {
    id: "holi",
    category: "festival",
    translations: {
      en: {
        title: "Holi (Phalguna Purnima / Vasantotsava)",
        devanagari: "होली / वसन्तोत्सव",
        description: "Sacred spring festival of divine colors in Vrindavan.",
      },
    },
    applicableTraditions: ["gaudiya_vaishnava", "iskcon", "vaishnava_general", "smarta", "generic_panchang"],
    applicableRegionalSystems: ["amanta", "purnimanta", "tamil_solar"],
    amantaMonthIndex: 11, // Phalguna
    requiresAdhikaMasa: false,
    paksha: "shukla",
    tithiNumber: 15,
    timingRule: "udaya_sunrise",
    fastingType: "none",
    provenance: "Dharma Sindhu / Braj tradition (Phalguna Shukla Purnima)",
    verificationStatus: "verified_with_tradition_disagreements",
    exceptionsAndDisagreements: [
      "Holika Dahan occurs on Pradosha Purnima (avoiding Bhadra); Rangwali Holi / Dhulandi follows on Krishna Pratipat morning in North India.",
    ],
  },
];

export const EKADASHI_NAME_BY_AMANTA_MONTH: readonly {
  shukla: { id: string; title: string; devanagari: string };
  krishna: { id: string; title: string; devanagari: string };
}[] = [
  { shukla: { id: "kamada_ekadashi", title: "Kamada Ekadashi", devanagari: "कामदा एकादशी" }, krishna: { id: "papamocani_ekadashi", title: "Papamocani Ekadashi", devanagari: "पापमोचनी एकादशी" } },
  { shukla: { id: "mohini_ekadashi", title: "Mohini Ekadashi", devanagari: "मोहिनी एकादशी" }, krishna: { id: "varuthini_ekadashi", title: "Varuthini Ekadashi", devanagari: "वरूथिनी एकादशी" } },
  { shukla: { id: "nirjala_ekadashi", title: "Nirjala Ekadashi", devanagari: "निर्जला एकादशी" }, krishna: { id: "apara_ekadashi", title: "Apara Ekadashi", devanagari: "अपरा एकादशी" } },
  { shukla: { id: "devashayani_ekadashi", title: "Devashayani Ekadashi", devanagari: "देवशयनी एकादशी" }, krishna: { id: "yogini_ekadashi", title: "Yogini Ekadashi", devanagari: "योगिनी एकादशी" } },
  { shukla: { id: "shravana_putrada_ekadashi", title: "Shravana Putrada Ekadashi", devanagari: "श्रावण पुत्रदा एकादशी" }, krishna: { id: "kamika_ekadashi", title: "Kamika Ekadashi", devanagari: "कामिका एकादशी" } },
  { shukla: { id: "parivartini_ekadashi", title: "Parivartini Ekadashi", devanagari: "परिवर्तिनी एकादशी" }, krishna: { id: "aja_ekadashi", title: "Aja Ekadashi", devanagari: "अजा एकादशी" } },
  { shukla: { id: "papankusha_ekadashi", title: "Papankusha Ekadashi", devanagari: "पापांकुशा एकादशी" }, krishna: { id: "indira_ekadashi", title: "Indira Ekadashi", devanagari: "इन्दिरा एकादशी" } },
  { shukla: { id: "devutthana_ekadashi", title: "Devutthana (Prabodhini) Ekadashi", devanagari: "देवोत्थान एकादशी" }, krishna: { id: "rama_ekadashi", title: "Rama Ekadashi", devanagari: "रमा एकादशी" } },
  { shukla: { id: "mokshada_ekadashi", title: "Mokshada Ekadashi", devanagari: "मोक्षदा एकादशी" }, krishna: { id: "utpanna_ekadashi", title: "Utpanna Ekadashi", devanagari: "उत्पन्ना एकादशी" } },
  { shukla: { id: "pausha_putrada_ekadashi", title: "Pausha Putrada Ekadashi", devanagari: "पौष पुत्रदा एकादशी" }, krishna: { id: "saphala_ekadashi", title: "Saphala Ekadashi", devanagari: "सफला एकादशी" } },
  { shukla: { id: "bhaimi_jaya_ekadashi", title: "Bhaimi (Jaya) Ekadashi", devanagari: "भैमी (जया) एकादशी" }, krishna: { id: "shattila_ekadashi", title: "Shat-tila Ekadashi", devanagari: "षट्-तिला एकादशी" } },
  { shukla: { id: "amalaki_ekadashi", title: "Amalaki Ekadashi", devanagari: "आमलकी एकादशी" }, krishna: { id: "vijaya_ekadashi", title: "Vijaya Ekadashi", devanagari: "विजया एकादशी" } },
];

export const ADHIKA_EKADASHI_NAMES = {
  shukla: { id: "padmini_ekadashi", title: "Padmini Ekadashi", devanagari: "पद्मिनी एकादशी" },
  krishna: { id: "parama_ekadashi", title: "Parama Ekadashi", devanagari: "परमा एकादशी" },
} as const;
