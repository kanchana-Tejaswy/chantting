"use client";

import * as React from "react";
import {
  CalendarDays,
  Check,
  Flame,
  Sparkles,
  Users,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import type { CalendarDay } from "@/lib/calendar/types";
import { cn } from "@/lib/cn";

const WEEKDAYS = [
  { short: "Sun", full: "Sunday", devanagari: "रवि" },
  { short: "Mon", full: "Monday", devanagari: "सोम" },
  { short: "Tue", full: "Tuesday", devanagari: "मंगल" },
  { short: "Wed", full: "Wednesday", devanagari: "बुध" },
  { short: "Thu", full: "Thursday", devanagari: "गुरु" },
  { short: "Fri", full: "Friday", devanagari: "शुक्र" },
  { short: "Sat", full: "Saturday", devanagari: "शनि" },
];

interface MonthGridProps {
  days: CalendarDay[];
  onSelectDay: (day: CalendarDay) => void;
  filter: "all" | "ekadashi" | "festivals" | "satsang" | "sadhana";
}

function formatConciseTithi(day: CalendarDay): string {
  if (day.tithiNumber === 15 || day.tithiName.includes("/")) {
    return day.paksha === "shukla" ? "Purnima" : "Amavasya";
  }
  return day.tithiName;
}

export function MonthGrid({ days, onSelectDay, filter }: MonthGridProps) {
  function doesDayMatchFilter(day: CalendarDay): boolean {
    if (filter === "all") return true;
    if (filter === "ekadashi") return day.isEkadashi;
    if (filter === "festivals") return day.isMajorFestival;
    if (filter === "satsang") return Boolean(day.satsangEvents && day.satsangEvents.length > 0);
    if (filter === "sadhana") return Boolean(day.sadhana && day.sadhana.completed_rounds > 0);
    return true;
  }

  return (
    <div className="overflow-hidden rounded-[20px] border border-gold-antique/30 bg-[#FAF6EC] shadow-sacred-sm transition-all duration-200">
      {/* 7-column Weekday Header */}
      <div className="grid grid-cols-7 border-b border-sandalwood-border/60 bg-gradient-to-r from-linen via-paper to-linen text-center text-xs font-semibold text-ink">
        {WEEKDAYS.map((wd) => (
          <div key={wd.short} className="py-3 px-1.5 sm:py-3.5 border-e border-sandalwood-border/40 last:border-e-0">
            <span className="hidden sm:inline tracking-wider uppercase font-display text-[11px] text-ink-muted">
              {wd.full}
            </span>
            <span className="sm:hidden font-display text-xs">{wd.short}</span>
            <span className="block font-devanagari text-[10px] font-normal text-gold-ink/80 mt-0.5">
              {wd.devanagari}
            </span>
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 auto-rows-fr gap-px bg-[#EFEAE0]">
        {days.map((day) => {
          const matches = doesDayMatchFilter(day);
          const hasFestivals = day.festivals.length > 0;
          const primaryFest = day.festivals[0];
          const conciseTithi = formatConciseTithi(day);

          return (
            <button
              type="button"
              key={day.date}
              onClick={() => onSelectDay(day)}
              className={cn(
                "group relative flex min-h-[88px] sm:min-h-[126px] lg:min-h-[136px] flex-col justify-between p-2 sm:p-3 text-start transition-colors duration-150 ease-out cursor-pointer focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C29438]",
                day.isCurrentMonth
                  ? "bg-white hover:bg-[#FAF7F0]"
                  : "bg-[#F8F5EE] text-ink/45 hover:bg-[#F3EFE6]",
                day.isToday &&
                  "ring-[1.5px] ring-inset ring-[#C29438]/80 bg-[#FCF9F2] hover:bg-[#FAF5E8]",
                !matches && "opacity-35 hover:opacity-100"
              )}
            >
              {/* Day Cell Top: Number + Tithi Tag */}
              <div className="flex items-start justify-between gap-1.5">
                <span
                  className={cn(
                    "inline-flex size-6 sm:size-7 items-center justify-center rounded-full text-xs sm:text-sm font-bold tabular-nums transition-colors",
                    day.isToday
                      ? "bg-[#5C1D2B] text-[#F3E2B8] shadow-2xs"
                      : day.isEkadashi
                        ? "border border-[#E5C5CC] bg-[#F9ECEE] text-[#6E1F32]"
                        : day.isCurrentMonth
                          ? "text-ink group-hover:text-[#5C1D2B]"
                          : "text-ink-muted/65"
                  )}
                >
                  {day.dayOfMonth}
                </span>

                <span
                  className={cn(
                    "hidden sm:inline-block max-w-[92px] truncate rounded px-1.5 py-0.5 text-[10px] font-medium tracking-tight",
                    day.isEkadashi
                      ? "bg-[#FDF3F5] text-[#6E1F32] font-semibold"
                      : "text-ink-muted/85"
                  )}
                  title={`${conciseTithi} (${day.tithiDevanagari})`}
                >
                  {conciseTithi}
                </span>
              </div>

              {/* Day Cell Middle: Festival & Event Badges */}
              <div className="my-1.5 sm:my-2 flex-1 space-y-1.5">
                {day.isEkadashi && (
                  <span
                    title={primaryFest?.title ?? "Ekadashi"}
                    className="flex items-center gap-1 rounded-[6px] border border-[#E8C8CF] bg-[#FDF3F5] px-2 py-0.5 sm:py-1 text-[10px] font-semibold text-[#6E1F32] leading-tight"
                  >
                    <Flame className="size-2.5 shrink-0 text-[#9E364C] fill-[#9E364C]/20" aria-hidden="true" />
                    <span className="truncate">
                      {primaryFest?.title ? primaryFest.title.replace(/Ekadashi.*/, "") : "Ekadashi"}
                    </span>
                  </span>
                )}

                {hasFestivals && !day.isEkadashi && primaryFest && (
                  <span
                    title={primaryFest.title}
                    className="flex items-center gap-1 rounded-[6px] border border-[#E8D5A7] bg-[#FCF6E8] px-2 py-0.5 sm:py-1 text-[10px] font-medium text-[#7A5416] leading-tight"
                  >
                    <Sparkles className="size-2.5 shrink-0 text-[#C29438]" aria-hidden="true" />
                    <span className="truncate">{primaryFest.title}</span>
                  </span>
                )}

                {day.satsangEvents && day.satsangEvents.length > 0 && (
                  <span className="hidden sm:flex items-center gap-1 rounded-[6px] bg-peacock-deep/10 border border-peacock-deep/25 px-2 py-0.5 sm:py-1 text-[10px] font-medium text-peacock-deep leading-tight">
                    <Users className="size-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {day.satsangEvents.length === 1 ? day.satsangEvents[0]!.title : `${day.satsangEvents.length} Satsang`}
                    </span>
                  </span>
                )}
              </div>

              {/* Day Cell Bottom: Sādhana Chanting Progress Bead */}
              <div className="mt-auto flex items-center justify-between text-[10px] pt-1.5 border-t border-sandalwood-border/35">
                {day.sadhana ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-medium tabular-nums",
                      day.sadhana.target_met ? "text-peacock-deep" : "text-gold-ink"
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        day.sadhana.target_met ? "bg-peacock-deep" : "bg-gold-antique"
                      )}
                      aria-hidden="true"
                    />
                    <span>{day.sadhana.completed_rounds}r</span>
                  </span>
                ) : (
                  <span />
                )}

                {/* Mobile indicators dots */}
                <div className="flex sm:hidden items-center gap-1">
                  {day.isEkadashi && <span className="size-1.5 rounded-full bg-saffron-dye" />}
                  {hasFestivals && !day.isEkadashi && <span className="size-1.5 rounded-full bg-gold-antique" />}
                  {day.satsangEvents && day.satsangEvents.length > 0 && (
                    <span className="size-1.5 rounded-full bg-peacock-deep" />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
