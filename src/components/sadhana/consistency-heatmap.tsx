"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  HelpCircle,
  History,
  Info,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type {
  HeatmapCellStatus,
  HeatmapDayCell,
  HeatmapWeekColumn,
} from "@/lib/sadhana/analytics";
import type { SadhanaDayDetailPayload } from "@/lib/sadhana/queries";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAY_LABELS = ["Sun", "", "Tue", "", "Thu", "", "Sat"] as const;

function getCellClass(status: HeatmapCellStatus): string {
  switch (status) {
    case "future":
      return "border border-[#ECE7DC]/60 bg-[#F7F4EC]/50 opacity-35 cursor-not-allowed";
    case "missing_data":
      return "border border-[#E8E2D5] bg-[#F3EFE6] hover:border-[#C29438]/60 hover:bg-[#EBE4D4] hover:scale-110";
    case "zero_activity":
      return "border border-[#DDD6C8] bg-[#E7E2D8] hover:border-[#7A2638]/50 hover:scale-110";
    case "partial_low":
      return "border border-[#F0C869] bg-[#FCE8B2] hover:border-[#B45309] hover:scale-110";
    case "partial_medium":
      return "border border-[#D99526] bg-[#F5B942] hover:border-[#92400E] hover:scale-110";
    case "partial_high":
      return "border border-[#B45309] bg-[#D97724] hover:border-[#7A2638] hover:scale-110";
    case "target_met":
      return "border border-[#4A1220] bg-[#6E1F32] hover:border-[#2B0912] hover:scale-110 shadow-[0_0_6px_rgba(110,31,50,0.28)]";
  }
}

function describeCellAria(cell: HeatmapDayCell): string {
  if (cell.status === "future") return `${cell.date}: Upcoming date`;
  if (cell.status === "missing_data") return `${cell.date}: No record (missing / pre-join)`;
  if (cell.status === "zero_activity") {
    return `${cell.date}: 0 rounds recorded (target ${cell.effectiveTarget})`;
  }
  return `${cell.date}: ${cell.completedRounds} of ${cell.effectiveTarget} rounds${
    cell.targetMet ? " (target met)" : ""
  }`;
}

function formatShortHoverDate(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    if (!y || !m || !d) return isoDate;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return isoDate;
  }
}

function formatReadableDate(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    if (!y || !m || !d) return isoDate;
    const dateObj = new Date(Date.UTC(y, m - 1, d));
    return dateObj.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return isoDate;
  }
}

export interface ConsistencyHeatmapProps {
  selectedYear: number;
  currentYear: number;
  todayDate: string;
  weeks: HeatmapWeekColumn[];
  initialDayDetail: SadhanaDayDetailPayload;
  baseHref?: string;
}

export function ConsistencyHeatmap({
  selectedYear,
  currentYear,
  todayDate,
  weeks,
  initialDayDetail,
  baseHref = "/sadhana/analytics",
}: ConsistencyHeatmapProps) {
  const [selectedDate, setSelectedDate] = React.useState(initialDayDetail.date);
  const [detail, setDetail] =
    React.useState<SadhanaDayDetailPayload>(initialDayDetail);
  const [isLoadingDetail, setIsLoadingDetail] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [showGuide, setShowGuide] = React.useState(false);
  const [selectedCell, setSelectedCell] = React.useState<HeatmapDayCell | null>(null);
  const [hoveredCell, setHoveredCell] = React.useState<HeatmapDayCell | null>(null);
  const [viewRange, setViewRange] = React.useState<"full" | "90d">("full");

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const todayButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const cellButtonRefs = React.useRef<Map<string, HTMLButtonElement>>(new Map());

  const displayedWeeks = React.useMemo(() => {
    if (viewRange === "90d" && weeks.length > 13) {
      return weeks.slice(-13);
    }
    return weeks;
  }, [viewRange, weeks]);

  // Month header alignments
  const monthHeaders = React.useMemo(() => {
    const labels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;
    for (const week of displayedWeeks) {
      const firstCell = week.days.find((d) => d !== null);
      if (firstCell && firstCell.month !== lastMonth) {
        labels.push({
          weekIndex: week.weekIndex,
          label: MONTH_ABBR[firstCell.month]!,
        });
        lastMonth = firstCell.month;
      }
    }
    return labels;
  }, [displayedWeeks]);

  // Year summary metrics for quick understanding
  const yearSummary = React.useMemo(() => {
    let activeDays = 0;
    let targetMetDays = 0;
    let totalRounds = 0;
    let recordedDays = 0;

    for (const week of weeks) {
      for (const cell of week.days) {
        if (!cell || cell.status === "future") continue;
        if (cell.hasRecord) recordedDays++;
        if (cell.completedRounds > 0) {
          activeDays++;
          totalRounds += cell.completedRounds;
        }
        if (cell.targetMet) {
          targetMetDays++;
        }
      }
    }

    return { activeDays, targetMetDays, totalRounds, recordedDays };
  }, [weeks]);

  // Scroll to today's week on initial mount if viewing current year
  React.useEffect(() => {
    if (selectedYear === currentYear && scrollContainerRef.current) {
      // Find today's week index
      let targetWeekIndex = -1;
      for (const week of weeks) {
        if (week.days.some((d) => d?.date === todayDate)) {
          targetWeekIndex = week.weekIndex;
          break;
        }
      }

      if (targetWeekIndex >= 0) {
        const timer = setTimeout(() => {
          if (scrollContainerRef.current) {
            const container = scrollContainerRef.current;
            // Each week column is 14px + 4px gap = 18px
            const scrollPosition = Math.max(0, targetWeekIndex * 18 - container.clientWidth / 2);
            container.scrollTo({ left: scrollPosition, behavior: "smooth" });
          }
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [selectedYear, currentYear, todayDate, weeks]);

  const handleScrollToMonth = React.useCallback(
    (monthIdx: number) => {
      if (!scrollContainerRef.current) return;
      const targetLabel = MONTH_ABBR[monthIdx];
      const match = monthHeaders.find((m) => m.label === targetLabel);
      if (match) {
        const container = scrollContainerRef.current;
        const scrollPosition = Math.max(0, match.weekIndex * 18 - 24);
        container.scrollTo({ left: scrollPosition, behavior: "smooth" });
      }
    },
    [monthHeaders]
  );

  const handleScrollToToday = () => {
    if (scrollContainerRef.current) {
      let targetWeekIndex = -1;
      let todayCell: HeatmapDayCell | null = null;
      for (const week of weeks) {
        const found = week.days.find((d) => d?.date === todayDate);
        if (found) {
          targetWeekIndex = week.weekIndex;
          todayCell = found;
          break;
        }
      }

      if (targetWeekIndex >= 0) {
        const container = scrollContainerRef.current;
        const scrollPosition = Math.max(0, targetWeekIndex * 18 - container.clientWidth / 2);
        container.scrollTo({ left: scrollPosition, behavior: "smooth" });
      }

      if (todayCell) {
        void handleSelectDate(todayCell);
      }
    }
  };

  const handleGridKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, weekPos: number, dayIdx: number) => {
      let nextWeek = weekPos;
      let nextDay = dayIdx;
      if (e.key === "ArrowRight") nextWeek += 1;
      else if (e.key === "ArrowLeft") nextWeek -= 1;
      else if (e.key === "ArrowDown") nextDay += 1;
      else if (e.key === "ArrowUp") nextDay -= 1;
      else return;

      e.preventDefault();
      if (nextDay < 0) {
        nextDay = 6;
        nextWeek -= 1;
      } else if (nextDay > 6) {
        nextDay = 0;
        nextWeek += 1;
      }
      const targetWeek = displayedWeeks[nextWeek];
      const targetCell = targetWeek?.days[nextDay];
      if (targetCell && targetCell.status !== "future") {
        cellButtonRefs.current.get(targetCell.date)?.focus();
      }
    },
    [displayedWeeks]
  );

  const handleSelectDate = async (cell: HeatmapDayCell) => {
    if (cell.status === "future") return;
    setSelectedCell(cell);
    setSelectedDate(cell.date);
    setIsLoadingDetail(true);
    setDetailError(null);

    try {
      const res = await fetch(
        `/api/sadhana/day-detail?date=${encodeURIComponent(cell.date)}`
      );
      const json = (await res.json()) as SadhanaDayDetailPayload & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? "Unable to load selected day details.");
      }
      setDetail(json);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Could not load date detail."
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card surface="parchment" className="border-gold-border/70 shadow-xs">
        <CardHeader className="flex flex-col gap-4 border-b border-sandalwood-border/40 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold" className="text-xs">
                <LotusEmblem size={13} className="text-[#8C6F2D]" />
                <span>Daily Sādhana Map</span>
              </Badge>
              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-gold-ink hover:text-ink transition-colors cursor-pointer"
                aria-expanded={showGuide}
              >
                <HelpCircle className="size-3.5" />
                <span>{showGuide ? "Hide Beginner Guide" : "How to read this calendar"}</span>
              </button>
            </div>

            <CardTitle className="flex items-center gap-2 font-display text-2xl text-ink">
              <CalendarDays
                className="size-5 text-peacock-deep"
                strokeWidth={1.75}
                aria-hidden={true}
              />
              <span>Annual Consistency Calendar ({selectedYear})</span>
            </CardTitle>

            <CardDescription className="text-xs sm:text-sm text-ink-muted">
              Every tile represents one day of your chanting year. As you complete your rounds, each day blossoms with sacred color.
            </CardDescription>
          </div>

          {/* Navigation Controls: Single clean horizontal row */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Range Toggle */}
            <div
              role="group"
              aria-label="Calendar range view"
              className="inline-flex items-center rounded-xl border border-[#E5DEC9] bg-[#F3EFE6] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setViewRange("full")}
                aria-pressed={viewRange === "full"}
                className={cn(
                  "rounded-[9px] px-2.5 py-1 font-medium transition-all duration-150 cursor-pointer",
                  viewRange === "full"
                    ? "bg-paper text-ink shadow-2xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                Full Year
              </button>
              <button
                type="button"
                onClick={() => setViewRange("90d")}
                aria-pressed={viewRange === "90d"}
                className={cn(
                  "rounded-[9px] px-2.5 py-1 font-medium transition-all duration-150 cursor-pointer",
                  viewRange === "90d"
                    ? "bg-paper text-ink shadow-2xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                Last 90 Days
              </button>
            </div>

            {selectedYear === currentYear && (
              <button
                type="button"
                onClick={handleScrollToToday}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] hover:bg-gold-wash/50 hover:border-[#C29438]/60 px-3 text-xs font-medium text-ink shadow-2xs transition-all duration-150 active:scale-[0.98] cursor-pointer"
                title="Scroll directly to today's date"
              >
                <Flame className="size-3.5 text-[#7A2638]" />
                <span>Jump to Today</span>
              </button>
            )}

            <div className="inline-flex items-center gap-0.5 rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-0.5 shadow-2xs">
              <Link
                href={`${baseHref}?year=${selectedYear - 1}`}
                aria-label={`View year ${selectedYear - 1}`}
                className={buttonStyles({
                  variant: "ghost",
                  size: "sm",
                  className: "h-7 px-2 text-xs text-ink-muted hover:bg-paper hover:text-ink rounded-[9px]",
                })}
              >
                <ChevronLeft className="size-3.5" aria-hidden={true} />
                <span className="tabular-nums">{selectedYear - 1}</span>
              </Link>

              <span className="min-w-12 rounded-[9px] bg-paper px-2 py-1 text-center text-xs font-semibold text-ink tabular-nums shadow-2xs">
                {selectedYear}
              </span>

              {selectedYear < currentYear ? (
                <Link
                  href={`${baseHref}?year=${selectedYear + 1}`}
                  aria-label={`View year ${selectedYear + 1}`}
                  className={buttonStyles({
                    variant: "ghost",
                    size: "sm",
                    className: "h-7 px-2 text-xs text-ink-muted hover:bg-paper hover:text-ink rounded-[9px]",
                  })}
                >
                  <span className="tabular-nums">{selectedYear + 1}</span>
                  <ChevronRight className="size-3.5" aria-hidden={true} />
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="inline-flex h-7 items-center gap-0.5 px-2 text-xs text-ink-muted/40 cursor-not-allowed tabular-nums"
                >
                  <span>{selectedYear + 1}</span>
                  <ChevronRight className="size-3.5" aria-hidden={true} />
                </span>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* Beginner Onboarding Guide Banner */}
          {showGuide && (
            <div className="rounded-2xl border border-gold-border/80 bg-gradient-to-br from-paper to-gold-wash/40 p-4 sm:p-5 shadow-2xs animate-in fade-in-50 duration-200">
              <div className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold-antique/15 text-gold-ink">
                  <Sparkles className="size-4" />
                </div>
                <div className="space-y-2 text-xs">
                  <div>
                    <h3 className="font-semibold text-ink text-sm">
                      How to Read Your Annual Sādhana Calendar
                    </h3>
                    <p className="text-ink-muted leading-relaxed mt-0.5">
                      Think of this as a 365-day garland of devotion. Each vertical column is 1 week (Sunday to Saturday). Each box is 1 day. Click or tap any box to see exact rounds and times!
                    </p>
                  </div>

                  {/* 4 Interactive Visual Tiles Explained */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1.5">
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#E5DEC9] bg-paper p-2.5 shadow-2xs">
                      <span className="size-4 rounded-[4px] border border-[#E8E2D5] bg-[#F3EFE6] shrink-0" />
                      <div>
                        <span className="block font-semibold text-ink">1. Unrecorded Day</span>
                        <span className="text-[11px] text-ink-muted leading-tight block">
                          Before you joined or no chanting logged.
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl border border-[#E5DEC9] bg-paper p-2.5 shadow-2xs">
                      <span className="flex size-4 items-center justify-center rounded-[4px] border border-[#DDD6C8] bg-[#E7E2D8] shrink-0">
                        <span className="size-1 rounded-full bg-[#9C9283]" />
                      </span>
                      <div>
                        <span className="block font-semibold text-ink">2. Rest Day (0 rounds recorded)</span>
                        <span className="text-[11px] text-ink-muted leading-tight block">
                          Warm-stone tile with dot · 0 rounds logged.
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl border border-[#F0C869]/80 bg-paper p-2.5 shadow-2xs">
                      <span className="size-4 rounded-[4px] border border-[#D99526] bg-[#F5B942] shadow-2xs shrink-0" />
                      <div>
                        <span className="block font-semibold text-amber-900">3. Partial intensity (Active)</span>
                        <span className="text-[11px] text-ink-muted leading-tight block">
                          Warm saffron-to-amber · Chanted 1+ rounds!
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl border border-[#6E1F32]/30 bg-paper p-2.5 shadow-2xs">
                      <span className="flex size-4 items-center justify-center rounded-[4px] border border-[#4A1220] bg-[#6E1F32] shrink-0">
                        <span className="size-1 rounded-full bg-[#E5C378]" />
                      </span>
                      <div>
                        <span className="block font-semibold text-[#6E1F32]">4. Target Fulfilled!</span>
                        <span className="text-[11px] text-ink-muted leading-tight block">
                          Your full daily round commitment met.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quick Year Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-3.5 sm:p-4 transition-colors hover:border-[#D5C9AE]">
              <CalendarDays className="absolute top-3.5 right-3.5 size-4 text-ink-muted/45" aria-hidden={true} />
              <span className="block text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Active Days
              </span>
              <span className="mt-1.5 block text-2xl font-bold tracking-tight text-ink tabular-nums">
                {yearSummary.activeDays}
                <span className="text-xs font-normal text-ink-muted ml-1.5">days</span>
              </span>
            </div>

            <div className="relative rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-3.5 sm:p-4 transition-colors hover:border-[#D5C9AE]">
              <Flame className="absolute top-3.5 right-3.5 size-4 text-ink-muted/45" aria-hidden={true} />
              <span className="block text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Rounds Offered
              </span>
              <span className="mt-1.5 block text-2xl font-bold tracking-tight text-ink tabular-nums">
                {yearSummary.totalRounds.toLocaleString()}
                <span className="text-xs font-normal text-ink-muted ml-1.5">rounds</span>
              </span>
            </div>

            <div className="relative rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-3.5 sm:p-4 transition-colors hover:border-[#D5C9AE]">
              <CheckCircle2 className="absolute top-3.5 right-3.5 size-4 text-ink-muted/45" aria-hidden={true} />
              <span className="block text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Targets Fulfilled
              </span>
              <span className="mt-1.5 block text-2xl font-bold tracking-tight text-[#6E1F32] tabular-nums">
                {yearSummary.targetMetDays}
                <span className="text-xs font-normal text-ink-muted ml-1.5">days met</span>
              </span>
            </div>

            <div className="relative rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] p-3.5 sm:p-4 transition-colors hover:border-[#D5C9AE]">
              <History className="absolute top-3.5 right-3.5 size-4 text-ink-muted/45" aria-hidden={true} />
              <span className="block text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Days Recorded
              </span>
              <span className="mt-1.5 block text-2xl font-bold tracking-tight text-ink tabular-nums">
                {yearSummary.recordedDays}
                <span className="text-xs font-normal text-ink-muted ml-1.5">in {selectedYear}</span>
              </span>
            </div>
          </div>

          {/* Heatmap Grid & Clicked Day Section */}
          <div className="relative">
            {/* Clicked / Selected Day Summary Card (shown only on click, not hover) */}
            {selectedCell && (
              <div
                aria-live="polite"
                className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-border/80 bg-paper px-3.5 py-2 text-xs shadow-2xs animate-in fade-in-50 duration-150"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">
                    {formatReadableDate(selectedCell.date)}
                  </span>
                  <span className="text-ink-muted">·</span>
                  {selectedCell.status === "future" ? (
                    <span className="text-ink-muted">Upcoming date</span>
                  ) : selectedCell.status === "missing_data" ? (
                    <span className="text-ink-muted">No chanting record</span>
                  ) : selectedCell.status === "zero_activity" ? (
                    <span className="text-ink-muted flex items-center gap-1.5 font-medium">
                      <span className="inline-flex size-3 items-center justify-center rounded-[2px] border border-[#A89F91] bg-[#DFD9CE]">
                        <span className="h-[2px] w-1.5 rounded-full bg-[#6B6357]" />
                      </span>
                      <span>Rest Day (0 rounds recorded)</span>
                    </span>
                  ) : selectedCell.targetMet ? (
                    <span className="font-semibold text-peacock-green flex items-center gap-1">
                      <span>🌸 Target Met</span>
                      <span>({selectedCell.completedRounds} / {selectedCell.effectiveTarget} rounds)</span>
                    </span>
                  ) : (
                    <span className="font-medium text-amber-900 flex items-center gap-1.5">
                      <span className="inline-block size-3 rounded-[2px] border border-[#D97706] bg-[#FBBF24]" />
                      <span>Partial activity: {selectedCell.completedRounds} of {selectedCell.effectiveTarget} rounds</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-gold-ink">
                    Selected Day
                  </span>
                  <a
                    href="#daily-detail-panel"
                    className="text-[11px] text-ink-muted hover:text-ink underline"
                  >
                    View details below ↓
                  </a>
                  <button
                    type="button"
                    onClick={() => setSelectedCell(null)}
                    className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-gold-wash/50 transition-colors"
                    aria-label="Dismiss day banner"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Floating Rich Hover Tooltip Bar */}
            {hoveredCell && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F3] px-3 py-1.5 text-xs shadow-xs transition-all duration-150"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink">
                    {formatShortHoverDate(hoveredCell.date)}
                  </span>
                  <span className="text-ink-muted">·</span>
                  <span className="tabular-nums text-ink-muted">
                    {hoveredCell.status === "missing_data"
                      ? "No record"
                      : `${hoveredCell.completedRounds} / ${hoveredCell.effectiveTarget} rounds`}
                  </span>
                </div>
                <Badge
                  variant={hoveredCell.targetMet ? "gold" : "neutral"}
                  className={cn(
                    "text-[10px] py-0 px-2",
                    hoveredCell.targetMet && "border-[#4A1220]/30 bg-[#6E1F32] text-[#F3E2B8]"
                  )}
                >
                  {hoveredCell.status === "future"
                    ? "Upcoming"
                    : hoveredCell.status === "missing_data"
                      ? "Unrecorded"
                      : hoveredCell.status === "zero_activity"
                        ? "Rest day"
                        : hoveredCell.targetMet
                          ? "Target met"
                          : "In progress"}
                </Badge>
              </div>
            )}

            {/* Quick Month Jump Strip for Mobile & Touch Devices */}
            {viewRange === "full" && (
              <div className="mb-2.5 flex items-center gap-1 overflow-x-auto pb-1 text-[11px] font-medium scrollbar-none sm:hidden">
                <span className="shrink-0 text-[10px] font-semibold uppercase text-ink-muted pr-1">Jump:</span>
                {MONTH_ABBR.map((m, idx) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleScrollToMonth(idx)}
                    className="shrink-0 rounded-lg border border-[#E5DEC9] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink active:scale-95 transition-all shadow-2xs touch-manipulation"
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            {/* Scrollable Annual Heatmap Matrix */}
            <div
              ref={scrollContainerRef}
              className="overflow-x-auto pb-3 pt-1 scrollbar-thin scrollbar-thumb-sandalwood-border scrollbar-track-transparent"
            >
              <div className="inline-block min-w-full">
                {/* Month Header Row */}
                <div className="mb-2 flex pl-9">
                  <div
                    className="grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${displayedWeeks.length}, 14px)`,
                    }}
                  >
                    {displayedWeeks.map((w) => {
                      const match = monthHeaders.find(
                        (m) => m.weekIndex === w.weekIndex
                      );
                      const hasToday = w.days.some((d) => d?.date === todayDate);

                      return (
                        <div key={w.weekIndex} className="relative flex flex-col items-center">
                          {match && (
                            <span className="text-[10px] font-semibold text-ink-muted whitespace-nowrap">
                              {match.label}
                            </span>
                          )}
                          {hasToday && (
                            <span
                              title="Today"
                              className="absolute -top-3.5 text-[9px] font-bold text-[#7A2638] uppercase tracking-wider"
                            >
                              ▼
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sticky Weekday Labels + Week Columns */}
                <div className="flex gap-1.5">
                  <div className="sticky left-0 z-10 grid w-7 shrink-0 grid-rows-7 gap-1 bg-paper/95 pr-1 text-[10px] text-ink-muted font-medium backdrop-blur-xs">
                    {WEEKDAY_LABELS.map((lbl, idx) => (
                      <span key={idx} className="flex h-3.5 items-center">
                        {lbl}
                      </span>
                    ))}
                  </div>

                  <div
                    className="grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${displayedWeeks.length}, 14px)`,
                    }}
                  >
                    {displayedWeeks.map((week, weekPos) => (
                      <div key={week.weekIndex} className="grid grid-rows-7 gap-1">
                        {week.days.map((cell, dayIdx) => {
                          if (!cell) {
                            return (
                              <span
                                key={`empty-${week.weekIndex}-${dayIdx}`}
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            );
                          }

                          const isToday = cell.date === todayDate;
                          const isSelected = cell.date === selectedDate;

                          return (
                            <button
                              key={cell.date}
                              type="button"
                              ref={(el) => {
                                if (isToday) todayButtonRef.current = el;
                                if (el) {
                                  cellButtonRefs.current.set(cell.date, el);
                                } else {
                                  cellButtonRefs.current.delete(cell.date);
                                }
                              }}
                              disabled={cell.status === "future"}
                              onClick={() => void handleSelectDate(cell)}
                              onMouseEnter={() => setHoveredCell(cell)}
                              onMouseLeave={() => setHoveredCell((prev) => (prev?.date === cell.date ? null : prev))}
                              onFocus={() => setHoveredCell(cell)}
                              onBlur={() => setHoveredCell((prev) => (prev?.date === cell.date ? null : prev))}
                              onKeyDown={(e) => handleGridKeyDown(e, weekPos, dayIdx)}
                              aria-label={describeCellAria(cell)}
                              aria-pressed={isSelected}
                              className={cn(
                                "relative flex size-3.5 cursor-pointer items-center justify-center rounded-[3px] transition-all duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C29438] focus-visible:ring-offset-1 focus-visible:scale-110 touch-manipulation after:absolute after:-inset-1 after:content-['']",
                                getCellClass(cell.status),
                                isToday &&
                                  !isSelected &&
                                  "ring-2 ring-[#C29438] ring-offset-1 ring-offset-paper z-10",
                                isSelected &&
                                  "ring-2 ring-[#7A2638] ring-offset-2 ring-offset-paper z-20 scale-110 shadow-xs"
                              )}
                            >
                              {cell.status === "zero_activity" && (
                                <span
                                  aria-hidden="true"
                                  className="size-1 rounded-full bg-[#9C9283]"
                                />
                              )}
                              {cell.status === "target_met" && (
                                <span
                                  aria-hidden="true"
                                  className="size-1 rounded-full bg-[#E5C378]"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile horizontal scroll hint */}
            <p className="text-[11px] text-ink-muted/80 text-center sm:hidden mt-1">
              ← Swipe horizontally to explore all months →
            </p>
          </div>

          {/* Single-Row Scannable Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-[#E5DEC9] pt-4 text-xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5" title="Dates before registration or days with no records">
                <span className="inline-block size-3.5 rounded-[3px] border border-[#E8E2D5] bg-[#F3EFE6]" />
                <span>No record (missing / pre-join)</span>
              </span>

              <span className="inline-flex items-center gap-1.5" title="Day was opened but 0 rounds were completed">
                <span className="inline-flex size-3.5 items-center justify-center rounded-[3px] border border-[#DDD6C8] bg-[#E7E2D8]">
                  <span className="size-1 rounded-full bg-[#9C9283]" />
                </span>
                <span>0 rounds recorded</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px]">Less</span>
              <span className="inline-block size-3.5 rounded-[3px] border border-[#F0C869] bg-[#FCE8B2]" title="Partial (low)" />
              <span className="inline-block size-3.5 rounded-[3px] border border-[#D99526] bg-[#F5B942]" title="Partial (medium)" />
              <span className="inline-block size-3.5 rounded-[3px] border border-[#B45309] bg-[#D97724]" title="Partial (high)" />
              <span className="inline-flex size-3.5 items-center justify-center rounded-[3px] border border-[#4A1220] bg-[#6E1F32]" title="Target met">
                <span className="size-1 rounded-full bg-[#E5C378]" />
              </span>
              <span className="text-[11px] font-medium text-[#6E1F32]">More · Target met</span>
            </div>

            <span className="text-[11px] text-ink-muted">
              Click any day to inspect rounds
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Selected Date Detail Panel */}
      <Card id="daily-detail-panel" surface="elevated" className="border-gold-border/80 shadow-sm scroll-mt-6">
        <CardHeader className="flex flex-col gap-2 border-b border-sandalwood-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold" className="text-xs">
                <LotusEmblem size={12} className="text-[#8C6F2D]" />
                <span>Section E · Daily Activity Detail</span>
              </Badge>
              <CardTitle className="tabular-nums font-display text-xl sm:text-2xl text-ink">
                Daily Detail · {selectedDate}
              </CardTitle>
              {selectedDate === todayDate && (
                <Badge variant="gold" className="text-[10px]">
                  Today
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs sm:text-sm text-ink-muted mt-0.5">
              {formatReadableDate(selectedDate)} ·{" "}
              {selectedDate === todayDate
                ? "Live chanting progress for today"
                : "Historical sādhana record"}
            </CardDescription>
          </div>

          <div>
            {isLoadingDetail ? (
              <Badge variant="neutral">Loading day...</Badge>
            ) : !detail.hasRecord ? (
              <Badge variant="neutral">No record (missing / pre-join)</Badge>
            ) : detail.dailySadhana &&
              detail.dailySadhana.completed_rounds >=
                detail.dailySadhana.effective_daily_target ? (
              <Badge variant="peacock">
                <CheckCircle2 className="size-3 mr-1" />
                <span>Target met</span>
              </Badge>
            ) : detail.dailySadhana && detail.dailySadhana.completed_rounds > 0 ? (
              <Badge variant="gold">
                <Sparkles className="size-3 mr-1 text-[#8C6F2D]" />
                <span>Partial activity</span>
              </Badge>
            ) : (
              <Badge variant="neutral">0 rounds recorded</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {detailError && (
            <p role="alert" className="text-xs text-kumkum">
              {detailError}
            </p>
          )}

          {!detail.hasRecord ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-dashed border-sandalwood-strong/80 bg-linen/50 p-4 sm:p-5 text-sm text-ink-muted">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden={true} />
                <div className="space-y-0.5">
                  <p className="font-semibold text-ink text-sm">
                    No Sādhana record exists for {formatReadableDate(detail.date)}
                  </p>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    This is completely normal for days before you began chanting on Smaran, or rest days without logs. Every new day is a fresh opportunity to connect with the holy names!
                  </p>
                </div>
              </div>

              {selectedDate === todayDate ? (
                <Link
                  href="/sadhana/chant"
                  className={buttonStyles({
                    variant: "primary",
                    size: "sm",
                    className: "shrink-0 shadow-xs",
                  })}
                >
                  <Flame className="size-3.5" />
                  <span>Chant Today</span>
                </Link>
              ) : (
                <Link
                  href="/sadhana/chant"
                  className={buttonStyles({
                    variant: "secondary",
                    size: "sm",
                    className: "shrink-0 shadow-2xs text-xs font-semibold border-sandalwood-border/80",
                  })}
                >
                  <History className="size-3.5 text-gold-antique" />
                  <span>Log Sādhana in Japa</span>
                </Link>
              )}
            </div>
          ) : detail.dailySadhana ? (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-sandalwood-border/60 bg-linen/70 p-3.5">
                  <dt className="text-xs text-ink-muted font-medium">Completed</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-peacock-ink tabular-nums">
                    {detail.dailySadhana.completed_rounds}
                  </dd>
                  <span className="text-[10px] text-ink-muted">rounds</span>
                </div>

                <div className="rounded-xl border border-sandalwood-border/60 bg-linen/70 p-3.5">
                  <dt className="text-xs text-ink-muted font-medium">Original target</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-ink tabular-nums">
                    {detail.dailySadhana.original_daily_target}
                  </dd>
                  <span className="text-[10px] text-ink-muted">rounds</span>
                </div>

                <div className="rounded-xl border border-sandalwood-border/60 bg-linen/70 p-3.5">
                  <dt className="text-xs text-ink-muted font-medium">Carried pending</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-gold-ink tabular-nums">
                    +{detail.dailySadhana.previous_pending_balance}
                  </dd>
                  <span className="text-[10px] text-ink-muted">from previous day</span>
                </div>

                <div className="rounded-xl border border-sandalwood-border/60 bg-linen/70 p-3.5">
                  <dt className="text-xs text-ink-muted font-medium">Effective target</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-ink tabular-nums">
                    {detail.dailySadhana.effective_daily_target}
                  </dd>
                  <span className="text-[10px] text-ink-muted">commitment</span>
                </div>

                <div className="rounded-xl border border-sandalwood-border/60 bg-linen/70 p-3.5">
                  <dt className="text-xs text-ink-muted font-medium">Remaining / Extra</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-ink tabular-nums">
                    {detail.dailySadhana.remaining_balance} /{" "}
                    <span className="text-peacock-deep">{detail.dailySadhana.extra_rounds}</span>
                  </dd>
                  <span className="text-xs text-ink-muted">
                    {detail.dailySadhana.remaining_balance === 0 ? "Target met!" : "Remaining today"}
                  </span>
                </div>
              </dl>

              {/* Detailed Breakdown: Holy Names, Sessions & Records */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Chanting Sessions Detail */}
                <div className="rounded-xl border border-sandalwood-border/60 bg-paper/80 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span className="flex items-center gap-1.5">
                      <History className="size-3.5 text-peacock-deep" />
                      <span>Chanting Sessions ({detail.sessions.length})</span>
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {(detail.dailySadhana.completed_rounds * 108).toLocaleString()} holy names
                    </span>
                  </div>

                  {detail.sessions.length === 0 ? (
                    <p className="text-xs text-ink-muted italic">
                      No session container records logged for this date.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {detail.sessions.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-lg border border-sandalwood-border/40 bg-linen/50 p-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-ink">
                              {s.method === "japa_mala" ? "108-Bead Japa Mala" : "Manual Counter"}
                            </span>
                            <span className="text-[10px] text-ink-muted block">
                              Started: {new Date(s.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              {s.ended_at && ` · Ended: ${new Date(s.ended_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                            </span>
                          </div>
                          <Badge variant="neutral" className="tabular-nums text-[10px]">
                            {s.rounds_completed} {s.rounds_completed === 1 ? "round" : "rounds"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Chanting Records with Corrections / Reverted Entries */}
                <div className="rounded-xl border border-sandalwood-border/60 bg-paper/80 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span className="flex items-center gap-1.5">
                      <LotusEmblem size={13} className="text-gold-antique" />
                      <span>Round Contributions &amp; Submissions ({detail.records.length})</span>
                    </span>
                    <Link
                      href="/sadhana/chant"
                      className="text-[10px] text-gold-ink hover:underline font-semibold"
                    >
                      Japa Workspace →
                    </Link>
                  </div>

                  {detail.records.length === 0 ? (
                    <p className="text-xs text-ink-muted italic">
                      No individual round contributions logged for this date.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                      {detail.records.map((rec, idx) => (
                        <span
                          key={rec.id}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] tabular-nums font-medium shadow-2xs",
                            rec.is_reverted
                              ? "border-kumkum/40 bg-kumkum/10 text-kumkum line-through"
                              : "border-sandalwood-border/80 bg-paper text-ink"
                          )}
                          title={
                            rec.is_reverted
                              ? "Corrected / Reverted entry (excluded from totals)"
                              : `Recorded at ${rec.recorded_at}`
                          }
                        >
                          <span>#{detail.records.length - idx}</span>
                          <span>·</span>
                          <span>{rec.method === "japa_mala" ? "Japa" : "Manual"}</span>
                          <span>·</span>
                          <span>{rec.round_delta >= 0 ? `+${rec.round_delta}r` : `${rec.round_delta}r`}</span>
                          {rec.is_reverted && (
                            <span className="text-[9px] uppercase tracking-wider font-bold">
                              [Reverted]
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Carry Forward Ledger Info if present */}
              {detail.ledgerEntry && (
                <div className="rounded-xl border border-gold-border/60 bg-gold-wash/40 p-3 text-xs text-ink-muted flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-gold-antique shrink-0" />
                    <span>
                      Carry-forward ledger active: <strong>+{detail.ledgerEntry.carried_amount} rounds</strong> carried from {detail.ledgerEntry.from_date} (Policy: {detail.ledgerEntry.policy_applied}).
                    </span>
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
