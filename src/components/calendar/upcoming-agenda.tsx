"use client";

import * as React from "react";
import {
  CalendarDays,
  Clock,
  Flame,
  Info,
  Sparkles,
  Users,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import type { CalendarDay, MonthCalendarData } from "@/lib/calendar/types";
import { cn } from "@/lib/cn";

interface UpcomingAgendaProps {
  days: CalendarDay[];
  onSelectDay: (day: CalendarDay) => void;
  filter: "all" | "ekadashi" | "festivals" | "satsang" | "sadhana";
}

export function UpcomingAgenda({ days, onSelectDay, filter }: UpcomingAgendaProps) {
  // Filter for days that have festivals or events
  const relevantDays = days.filter((d) => {
    const hasContent =
      d.festivals.length > 0 ||
      (d.satsangEvents && d.satsangEvents.length > 0) ||
      (d.sadhana && d.sadhana.completed_rounds > 0);

    if (!hasContent) return false;

    if (filter === "ekadashi") return d.isEkadashi;
    if (filter === "festivals") return d.isMajorFestival;
    if (filter === "satsang") return Boolean(d.satsangEvents && d.satsangEvents.length > 0);
    if (filter === "sadhana") return Boolean(d.sadhana && d.sadhana.completed_rounds > 0);

    return true;
  });

  if (relevantDays.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-sandalwood-border p-12 text-center text-ink-muted bg-white/60">
        <LotusEmblem size={28} className="mx-auto text-gold-antique/60 mb-2" />
        <p className="text-sm font-medium text-ink">No events match the selected filter.</p>
        <p className="text-xs text-ink-muted mt-1">Try switching to &quot;All&quot; to see all sacred tithis and observances.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {relevantDays.map((day) => {
        const dateObj = new Date(`${day.date}T00:00:00Z`);
        const dayFormatted = new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(dateObj);

        return (
          <div
            key={day.date}
            onClick={() => onSelectDay(day)}
            className={cn(
              "group relative overflow-hidden rounded-[18px] border p-4 sm:p-6 transition-all duration-200 cursor-pointer shadow-2xs hover:shadow-sacred-sm hover:-translate-y-0.5",
              day.isToday
                ? "border-gold-antique/70 bg-gradient-to-r from-[#FAF5E8] to-[#FFFDF9]"
                : day.isEkadashi
                  ? "border-saffron-dye/40 bg-gradient-to-r from-[#FFF8F2] to-white"
                  : "border-sandalwood-border/60 bg-white hover:bg-linen/60"
            )}
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 sm:gap-5">
              {/* Date Column */}
              <div className="flex items-center sm:items-start gap-3.5 sm:gap-4 shrink-0 sm:min-w-[210px]">
                <div
                  className={cn(
                    "flex size-12 sm:size-14 shrink-0 flex-col items-center justify-center rounded-[12px] border tabular-nums transition-colors",
                    day.isToday
                      ? "border-[#C29438]/60 bg-[#5C1D2B] text-[#F3E2B8] font-bold shadow-2xs"
                      : day.isEkadashi
                        ? "border-[#E5C5CC] bg-[#F9ECEE] text-[#6E1F32] font-bold"
                        : "border-[#E5DEC9] bg-[#FAF8F3] text-ink"
                  )}
                >
                  <span className="text-[10px] uppercase tracking-wider opacity-85">
                    {dateObj.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}
                  </span>
                  <span className="text-base sm:text-lg font-bold leading-none">
                    {day.dayOfMonth}
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold text-ink">
                      {dayFormatted}
                    </span>
                    {day.isToday && (
                      <span className="rounded-full bg-gold-ink px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                        Today
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted font-serif">
                    {day.tithiNumber === 15 || day.tithiName.includes("/")
                      ? day.paksha === "shukla"
                        ? "Purnima"
                        : "Amavasya"
                      : day.tithiName}{" "}
                    ({day.tithiDevanagari}) • <span className="capitalize">{day.paksha}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted/80">{day.vedicMonth}</p>
                </div>
              </div>

              {/* Event Content & Guidelines */}
              <div className="flex-1 space-y-2">
                {day.festivals.map((fest) => (
                  <div key={fest.id} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-base font-bold text-ink group-hover:text-peacock-deep transition-colors">
                        {fest.title}
                      </h4>
                      <span className="font-devanagari text-xs text-gold-ink font-medium">
                        {fest.devanagari}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-ink/80">
                      {fest.description}
                    </p>

                    {fest.fastingRules && (
                      <p className="flex items-start gap-1.5 text-xs font-medium text-kumkum">
                        <Flame className="size-3.5 mt-0.5 shrink-0 text-saffron-dye" aria-hidden="true" />
                        <span>{fest.fastingRules}</span>
                      </p>
                    )}

                    {fest.paranaTime && (
                      <p className="flex items-center gap-1.5 text-xs text-peacock-deep">
                        <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Parana: {fest.paranaTime}</span>
                      </p>
                    )}
                  </div>
                ))}

                {/* Satsang Events */}
                {day.satsangEvents && day.satsangEvents.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-2">
                    {day.satsangEvents.map((ev) => (
                      <span
                        key={ev.id}
                        className="inline-flex items-center gap-1 rounded-full bg-peacock-deep/10 border border-peacock-deep/20 px-2.5 py-0.5 text-xs text-peacock-deep font-medium"
                      >
                        <Users className="size-3" aria-hidden="true" />
                        <span>
                          {ev.title} ({ev.duration_minutes}m)
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Sādhana Badge */}
              {day.sadhana && (
                <div className="shrink-0 sm:text-end pt-1 sm:pt-0">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
                      day.sadhana.target_met
                        ? "bg-peacock-deep/15 text-peacock-deep border border-peacock-deep/30 font-semibold"
                        : "bg-gold-antique/15 text-gold-ink border border-gold-antique/30"
                    )}
                  >
                    <LotusEmblem size={12} />
                    <span>{day.sadhana.completed_rounds} Rounds</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
