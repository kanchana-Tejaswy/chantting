"use client";

import * as React from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { Button } from "@/components/ui/button";
import { MonthGrid } from "./month-grid";
import { UpcomingAgenda } from "./upcoming-agenda";
import { PanchangHero } from "./panchang-hero";
import { DayDetailDialog } from "./day-detail-dialog";
import type { CalendarDay, MonthCalendarData, VaishnavaFestival } from "@/lib/calendar/types";
import { cn } from "@/lib/cn";

interface CalendarWorkspaceProps {
  initialCalendarData: MonthCalendarData;
}

type ViewMode = "grid" | "agenda";
type FilterType = "all" | "ekadashi" | "festivals" | "satsang" | "sadhana";

export function CalendarWorkspace({ initialCalendarData }: CalendarWorkspaceProps) {
  const [calendarData, setCalendarData] = React.useState<MonthCalendarData>(initialCalendarData);
  const [currentYear, setCurrentYear] = React.useState(initialCalendarData.year);
  const [currentMonth, setCurrentMonth] = React.useState(initialCalendarData.month);
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");
  const [filter, setFilter] = React.useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedDay, setSelectedDay] = React.useState<CalendarDay | null>(null);
  const [loading, setLoading] = React.useState(false);

  const fetchMonthData = React.useCallback(async (year: number, month: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/calendar?year=${year}&month=${month}`);
      if (res.ok) {
        const json = await res.json();
        if (json.calendar) {
          setCalendarData(json.calendar);
          setCurrentYear(year);
          setCurrentMonth(month);
        }
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  }, []);

  function handlePrevMonth() {
    let newYear = currentYear;
    let newMonth = currentMonth - 1;
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    }
    fetchMonthData(newYear, newMonth);
  }

  function handleNextMonth() {
    let newYear = currentYear;
    let newMonth = currentMonth + 1;
    if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    fetchMonthData(newYear, newMonth);
  }

  function handleJumpToday() {
    const [y, m] = initialCalendarData.todayPanchang.date.split("-").map(Number);
    if (y && m) {
      fetchMonthData(y, m);
      return;
    }
    const now = new Date();
    fetchMonthData(now.getFullYear(), now.getMonth() + 1);
  }

  // Filter days by search if user types in search bar
  const displayedDays = React.useMemo(() => {
    if (!searchQuery.trim()) {
      return calendarData.days;
    }
    const q = searchQuery.toLowerCase();
    return calendarData.days.filter((d) => {
      const festMatch = d.festivals.some(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          f.devanagari.includes(q) ||
          f.description.toLowerCase().includes(q)
      );
      const tithiMatch = d.tithiName.toLowerCase().includes(q) || d.tithiDevanagari.includes(q);
      const eventMatch = d.satsangEvents?.some((ev) => ev.title.toLowerCase().includes(q));
      return festMatch || tithiMatch || eventMatch;
    });
  }, [calendarData.days, searchQuery]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 animate-fade-in">
      {/* 1. Today's Sacred Panchang Guidance Hero Card */}
      <PanchangHero
        todayPanchang={calendarData.todayPanchang}
        onSelectFestival={(fest) => {
          const matchingDay = calendarData.days.find((d) =>
            d.festivals.some((f) => f.id === fest.id)
          );
          if (matchingDay) {
            setSelectedDay(matchingDay);
          }
        }}
      />

      {/* 2. Calendar Toolbar: Month Controls, View Toggles, Filter Pills */}
      <div className="flex flex-col gap-4 border-b border-sandalwood-border/60 pb-5 sm:pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
          {/* Month & Year Navigation */}
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink tabular-nums sm:min-w-[176px]">
              {calendarData.monthName}
            </h2>

            <div className="flex items-center gap-1 rounded-full border border-sandalwood-border bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-linen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-antique"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="cursor-pointer rounded-full px-3 py-1 text-xs font-semibold text-gold-ink hover:bg-linen transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-linen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-antique"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>

            {loading && (
              <span className="text-xs text-ink-muted animate-pulse font-medium">
                Syncing...
              </span>
            )}
          </div>

          {/* Right: View Toggle (Grid vs Agenda) & Search */}
          <div className="flex items-center justify-between sm:justify-end gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search festival or tithi..."
                className="min-h-9 w-full sm:w-48 lg:w-60 rounded-full border border-sandalwood-border bg-paper ps-8 pe-3 text-xs text-ink placeholder:text-ink-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-antique shadow-2xs"
              />
            </div>

            <div className="flex shrink-0 items-center rounded-full border border-sandalwood-border bg-paper p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "grid"
                    ? "bg-krishna-midnight text-gold-antique shadow-sacred-xs font-semibold"
                    : "text-ink-muted hover:text-ink hover:bg-linen"
                )}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Grid</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("agenda")}
                aria-pressed={viewMode === "agenda"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "agenda"
                    ? "bg-krishna-midnight text-gold-antique shadow-sacred-xs font-semibold"
                    : "text-ink-muted hover:text-ink hover:bg-linen"
                )}
              >
                <List className="size-3.5" aria-hidden="true" />
                <span>Agenda</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All Observances", icon: CalendarDays },
              { id: "ekadashi", label: "Ekadashis & Fasts", icon: Flame, color: "text-saffron-dye" },
              { id: "festivals", label: "Major Festivals", icon: Sparkles, color: "text-gold-antique" },
              { id: "satsang", label: "Satsang Events", icon: Users, color: "text-peacock-deep" },
              { id: "sadhana", label: "My Sādhana", icon: LotusEmblem, isComponent: true },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer shadow-2xs",
                  active
                    ? "bg-krishna-midnight text-gold-antique font-semibold ring-1 ring-gold-antique/40 shadow-xs"
                    : "border border-sandalwood-border bg-paper text-ink-muted hover:bg-linen hover:text-ink"
                )}
              >
                {/* @ts-expect-error icon type polymorphism */}
                {item.isComponent ? <Icon size={13} /> : <Icon className={cn("size-3.5", item.color)} aria-hidden="true" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Calendar View */}
      {viewMode === "grid" ? (
        <MonthGrid
          days={displayedDays}
          onSelectDay={(day) => setSelectedDay(day)}
          filter={filter}
        />
      ) : (
        <UpcomingAgenda
          days={displayedDays}
          onSelectDay={(day) => setSelectedDay(day)}
          filter={filter}
        />
      )}

      {/* 4. Selected Day Deep Inspection Dialog */}
      <DayDetailDialog
        day={selectedDay}
        onClose={() => setSelectedDay(null)}
      />
    </div>
  );
}
