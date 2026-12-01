/**
 * SMARAN (स्मरण) — Vaishnava Calendar & Panchang Type Definitions
 *
 * Defines sacred astronomical, lunar tithi, festival, fasting,
 * Sādhana completion, and community Satsang calendar structures.
 */

export type Paksha = "shukla" | "krishna";

export type FastingType =
  | "none"
  | "ekadashi"
  | "nirjala"
  | "fast_till_noon"
  | "fast_till_dusk"
  | "fast_till_moonrise"
  | "fast_till_midnight";

export type CalendarEventCategory =
  | "ekadashi"
  | "appearance"
  | "disappearance"
  | "festival"
  | "satsang"
  | "sadhana";

export interface VaishnavaFestival {
  id: string;
  title: string;
  devanagari: string;
  category: CalendarEventCategory;
  fastingType: FastingType;
  fastingRules?: string;
  paranaTime?: string;
  description: string;
  significance?: string;
  holyPastime?: string;
}

export interface SatsangCommunityEventBrief {
  id: string;
  room_id: string | null;
  room_name: string | null;
  room_slug: string | null;
  title: string;
  topic: string;
  event_date: string;
  duration_minutes: number;
  location_info?: string | null;
  participant_count: number;
}

export interface DailySadhanaBrief {
  completed_rounds: number;
  target_rounds: number;
  target_met: boolean;
  policy_applied?: string;
  pending_balance?: number;
}

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  isCurrentMonth: boolean;
  isToday: boolean;
  tithiNumber: number; // 1..15
  tithiName: string;
  tithiDevanagari: string;
  paksha: Paksha;
  vedicMonth: string;
  vedicMonthDevanagari: string;
  presidingDeity: string;
  festivals: VaishnavaFestival[];
  isEkadashi: boolean;
  isMajorFestival: boolean;
  fastingType: FastingType;
  paranaTime?: string;
  satsangEvents?: SatsangCommunityEventBrief[];
  sadhana?: DailySadhanaBrief;
}

export interface MonthCalendarData {
  year: number;
  month: number; // 1-12
  monthName: string;
  days: CalendarDay[];
  upcomingHighlights: {
    date: string;
    festival: VaishnavaFestival;
    daysUntil: number;
  }[];
  todayPanchang: {
    date: string;
    tithiName: string;
    tithiDevanagari: string;
    paksha: Paksha;
    vedicMonth: string;
    vedicMonthDevanagari: string;
    presidingDeity: string;
    activeFestival?: VaishnavaFestival;
    nextEkadashi?: {
      date: string;
      name: string;
      daysRemaining: number;
      paranaWindow: string;
    };
  };
}
