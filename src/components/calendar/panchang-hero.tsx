"use client";

import * as React from "react";
import {
  CalendarDays,
  Clock,
  Flame,
  Info,
  Sparkles,
  Sun,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import type { MonthCalendarData, VaishnavaFestival } from "@/lib/calendar/types";
import { cn } from "@/lib/cn";

interface PanchangHeroProps {
  todayPanchang: MonthCalendarData["todayPanchang"];
  onSelectFestival?: (festival: VaishnavaFestival) => void;
}

export function PanchangHero({
  todayPanchang,
  onSelectFestival,
}: PanchangHeroProps) {
  const {
    tithiName,
    tithiDevanagari,
    paksha,
    vedicMonth,
    vedicMonthDevanagari,
    presidingDeity,
    activeFestival,
    nextEkadashi,
  } = todayPanchang;

  const formattedToday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${todayPanchang.date}T00:00:00Z`));

  return (
    <section
      aria-label="Today's sacred guidance and panchang"
      className="relative overflow-hidden rounded-[22px] border border-gold-antique/30 bg-gradient-to-br from-[#FAF6EC] via-[#F4EDE0] to-[#EFE5D3] p-5 sm:p-8 shadow-[0_12px_32px_-12px_rgba(26,19,11,0.12)] transition-all duration-300"
    >
      {/* Decorative Vrindavan sacred radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -end-24 size-80 rounded-full bg-[radial-gradient(circle,rgba(214,168,72,0.22)_0%,rgba(196,154,69,0.06)_45%,transparent_70%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -start-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(42,134,121,0.14)_0%,transparent_70%)] blur-2xl"
      />

      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        {/* Left: Today's Vedic Anchor */}
        <div className="max-w-xl space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-antique/40 bg-white/70 px-3 py-1 text-xs font-semibold tracking-wide text-gold-ink shadow-2xs backdrop-blur-sm">
              <Sun className="size-3.5 text-gold-antique" aria-hidden="true" />
              <span>DAIVA PANCHANG</span>
              <span className="text-ink-muted/50">•</span>
              <span className="font-devanagari font-normal text-ink">पंचांग</span>
            </span>

            {activeFestival && (
              <span className="inline-flex items-center gap-1 rounded-full bg-saffron-dye/15 border border-saffron-dye/30 px-2.5 py-0.5 text-xs font-medium text-kumkum">
                <Flame className="size-3.5 text-saffron-dye fill-saffron-dye/20" aria-hidden="true" />
                <span>{activeFestival.title}</span>
              </span>
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {formattedToday}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-muted">
              <span className="font-medium text-ink font-serif">
                {tithiName.includes("/")
                  ? paksha === "shukla"
                    ? "Purnima"
                    : "Amavasya"
                  : tithiName}{" "}
                ({tithiDevanagari})
              </span>
              <span>•</span>
              <span className="capitalize">{paksha} Paksha</span>
              <span>•</span>
              <span>
                {vedicMonth} ({vedicMonthDevanagari})
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-ink/75 pt-1">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#5C1D2B] text-[#F3E2B8]">
              <LotusEmblem size={12} />
            </span>
            <span>
              Presiding Transcendental Deity:{" "}
              <strong className="font-medium text-ink">{presidingDeity}</strong>
            </span>
          </div>
        </div>

        {/* Right: Next Ekadashi Countdown & Fasting Banner */}
        {nextEkadashi && (
          <div className="w-full lg:max-w-[420px]">
            <div className="group relative overflow-hidden rounded-[18px] border border-[rgba(212,175,55,0.25)] bg-[#2D181E] p-5 sm:p-6 text-[#FBF8F1] shadow-[0_10px_28px_-8px_rgba(45,24,30,0.32)] transition-all duration-300 hover:border-[rgba(212,175,55,0.45)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.16),transparent_65%)]"
              />

              <div className="relative z-10 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full bg-gold-antique/20 text-gold-antique">
                      <Flame className="size-4 fill-gold-antique/20" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-gold-antique">
                      Upcoming Holy Fast
                    </span>
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums shadow-xs",
                      nextEkadashi.daysRemaining === 0
                        ? "bg-kumkum text-white animate-pulse"
                        : nextEkadashi.daysRemaining === 1
                        ? "bg-saffron-dye text-white"
                        : "bg-white/15 text-gold-light border border-white/10"
                    )}
                  >
                    {nextEkadashi.daysRemaining === 0
                      ? "Today is Ekadashi!"
                      : nextEkadashi.daysRemaining === 1
                      ? "Tomorrow"
                      : `In ${nextEkadashi.daysRemaining} days`}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-lg font-semibold text-[#FBF8F1] group-hover:text-gold-light transition-colors">
                    {nextEkadashi.name}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#E5D7C6]/85 tabular-nums">
                    <Clock className="size-3.5 shrink-0 text-gold-antique" aria-hidden="true" />
                    <span>Parana (fast breaking): {nextEkadashi.paranaWindow}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-[#E5D7C6]/80">
                  <span className="flex items-center gap-1 text-[11px]">
                    <Sparkles className="size-3 text-gold-antique" aria-hidden="true" />
                    Grains & beans restricted • Extra Japa
                  </span>
                  {activeFestival && onSelectFestival && (
                    <button
                      type="button"
                      onClick={() => onSelectFestival(activeFestival)}
                      className="cursor-pointer text-gold-antique hover:text-gold-light font-medium underline underline-offset-2 transition-colors"
                    >
                      View details
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
