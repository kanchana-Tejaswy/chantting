"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Info,
  MapPin,
  Share2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { Button } from "@/components/ui/button";
import type { CalendarDay, VaishnavaFestival } from "@/lib/calendar/types";
import { cn } from "@/lib/cn";

interface DayDetailDialogProps {
  day: CalendarDay | null;
  onClose: () => void;
}

export function DayDetailDialog({ day, onClose }: DayDetailDialogProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    if (day) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [day, onClose]);

  if (!day) return null;

  const dateObj = new Date(`${day.date}T00:00:00Z`);
  const formattedLong = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(dateObj);

  function generateIcsFile() {
    const festTitle = day?.festivals[0]?.title ?? `Vaishnava Observance — ${day?.tithiName}`;
    const desc = day?.festivals[0]?.description ?? `${day?.tithiName} (${day?.tithiDevanagari}), ${day?.vedicMonth}`;
    const dateFormatted = day?.date.replace(/-/g, "") ?? "";

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SMARAN//Vaishnava Calendar//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `SUMMARY:${festTitle} — SMARAN`,
      `DESCRIPTION:${desc}`,
      `DTSTART;VALUE=DATE:${dateFormatted}`,
      `DTEND;VALUE=DATE:${dateFormatted}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `smaran-${day?.date}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleShare() {
    const text = `🪷 SMARAN Vaishnava Calendar\n📅 ${formattedLong}\n✨ Tithi: ${day?.tithiName} (${day?.tithiDevanagari})\n🌙 ${day?.vedicMonth}\n${day?.festivals.map((f) => `• ${f.title}`).join("\n") ?? ""}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-krishna-midnight/60 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-date-title"
        className="relative flex flex-col w-full max-w-xl max-h-[90vh] overflow-hidden rounded-[24px] border border-gold-antique/40 bg-gradient-to-b from-[#FAF6EC] to-[#F5EFE6] text-ink shadow-[0_24px_64px_-16px_rgba(13,22,40,0.35)]"
      >
        {/* Sacred Header Banner */}
        <div className="relative border-b border-sandalwood-border/60 bg-gradient-to-r from-krishna-midnight via-[#152336] to-krishna-midnight px-5 py-5 sm:px-7 sm:py-6 text-ink-on-dark">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -end-12 size-40 rounded-full bg-gold-antique/20 blur-xl"
          />

          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-gold-antique/20 text-gold-antique shadow-2xs">
                  <LotusEmblem size={16} />
                </span>
                <span className="text-xs font-semibold tracking-wider uppercase text-gold-antique">
                  Daily Panchang & Seva
                </span>
              </div>
              <h2
                id="dialog-date-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white"
              >
                {formattedLong}
              </h2>
              <p className="text-xs text-ink-muted-dark flex flex-wrap items-center gap-x-2">
                <span className="font-serif font-medium text-gold-light">
                  {day.tithiName} ({day.tithiDevanagari})
                </span>
                <span>•</span>
                <span className="capitalize">{day.paksha} Paksha</span>
                <span>•</span>
                <span>{day.vedicMonth}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-antique"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Festivals & Holy Appearances */}
          {day.festivals.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wider uppercase text-ink-muted flex items-center gap-1.5">
                <Flame className="size-3.5 text-saffron-dye" aria-hidden="true" />
                Holy Festivals & Vratas
              </h3>

              <div className="space-y-3">
                {day.festivals.map((fest) => (
                  <div
                    key={fest.id}
                    className="overflow-hidden rounded-[16px] border border-gold-antique/30 bg-white/80 p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-bold text-ink">
                          {fest.title}
                        </h4>
                        <p className="font-devanagari text-xs text-gold-ink font-medium">
                          {fest.devanagari}
                        </p>
                      </div>

                      {fest.fastingType !== "none" && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-saffron-dye/15 border border-saffron-dye/30 px-2.5 py-0.5 text-[11px] font-semibold text-kumkum">
                          <Flame className="size-3 fill-saffron-dye/30" aria-hidden="true" />
                          <span className="capitalize">
                            {fest.fastingType.replace(/_/g, " ")}
                          </span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-ink/85">
                      {fest.description}
                    </p>

                    {fest.fastingRules && (
                      <div className="rounded-[10px] bg-linen/90 border border-sandalwood-border/60 p-2.5 text-xs text-ink/80 space-y-1">
                        <p className="font-semibold text-ink flex items-center gap-1">
                          <Info className="size-3.5 text-gold-antique" aria-hidden="true" />
                          Fasting Guidelines:
                        </p>
                        <p>{fest.fastingRules}</p>
                        {fest.paranaTime && (
                          <p className="text-[11px] font-medium text-peacock-deep pt-0.5">
                            Parana (breaking fast): {fest.paranaTime}
                          </p>
                        )}
                      </div>
                    )}

                    {fest.holyPastime && (
                      <div className="rounded-[10px] bg-gold-antique/10 border border-gold-antique/20 p-2.5 text-xs text-ink/90 space-y-0.5">
                        <p className="font-semibold text-gold-ink flex items-center gap-1">
                          <Sparkles className="size-3 text-gold-antique" aria-hidden="true" />
                          Transcendental Pastime:
                        </p>
                        <p className="italic text-[11px] leading-relaxed">
                          {fest.holyPastime}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-[14px] border border-dashed border-sandalwood-border p-4 text-center text-xs text-ink-muted">
              <p>Regular devotional day in Sri Vrindavan Dham.</p>
              <p className="mt-0.5 text-ink/75">
                Daily regulated chanting and hearing of Srimad Bhagavatam recommended.
              </p>
            </div>
          )}

          {/* Sādhana Chanting Progress on this Date */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wider uppercase text-ink-muted flex items-center gap-1.5">
              <LotusEmblem size={14} />
              Personal Sādhana Record
            </h3>

            {day.sadhana ? (
              <div className="rounded-[14px] border border-gold-antique/30 bg-white/80 p-3.5 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full text-white shadow-2xs",
                      day.sadhana.target_met ? "bg-peacock-deep" : "bg-gold-ink"
                    )}
                  >
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {day.sadhana.completed_rounds} / {day.sadhana.target_rounds} Rounds
                    </p>
                    <p className="text-xs text-ink-muted">
                      {day.sadhana.target_met ? "Daily target fulfilled" : "Target partially completed"}
                    </p>
                  </div>
                </div>

                <Link
                  href="/sadhana"
                  className="rounded-full border border-sandalwood-border px-3 py-1 text-xs font-medium text-ink hover:bg-linen transition-colors"
                >
                  View Details
                </Link>
              </div>
            ) : (
              <div className="rounded-[14px] border border-sandalwood-border/70 bg-white/60 p-3.5 flex items-center justify-between text-xs text-ink-muted">
                <span>No chanting session logged for this date.</span>
                <Link
                  href="/sadhana/chant"
                  className="rounded-full bg-krishna-midnight px-3 py-1 text-xs font-medium text-gold-antique hover:bg-black transition-colors"
                >
                  Chant Now
                </Link>
              </div>
            )}
          </div>

          {/* Community Satsang Events on this Date */}
          {day.satsangEvents && day.satsangEvents.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider uppercase text-ink-muted flex items-center gap-1.5">
                <Users className="size-3.5 text-peacock-deep" aria-hidden="true" />
                Community Satsang Events ({day.satsangEvents.length})
              </h3>

              <div className="space-y-2">
                {day.satsangEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[14px] border border-peacock-deep/20 bg-peacock-deep/5 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-ink">{ev.title}</h4>
                      <span className="rounded-full bg-peacock-deep px-2 py-0.5 text-[10px] font-medium text-white">
                        {ev.topic.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                      <span className="flex items-center gap-1">
                        <Clock className="size-3" aria-hidden="true" />
                        {new Date(ev.event_date).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        ({ev.duration_minutes}m)
                      </span>
                      {ev.room_name && (
                        <span>
                          Room: <strong>{ev.room_name}</strong>
                        </span>
                      )}
                      {ev.location_info && (
                        <span className="flex items-center gap-1">
                          <MapPin className="size-3" aria-hidden="true" />
                          {ev.location_info}
                        </span>
                      )}
                    </div>

                    {ev.room_slug && (
                      <div className="pt-1">
                        <Link
                          href={`/rooms/${ev.room_slug}`}
                          className="inline-flex text-xs font-medium text-peacock-deep hover:underline"
                        >
                          Open Room & View Event →
                        </Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="border-t border-sandalwood-border/60 bg-paper/90 px-5 py-3.5 sm:px-7 sm:py-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={generateIcsFile}
              className="inline-flex items-center gap-1.5 rounded-full border border-sandalwood-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-linen transition-colors shadow-2xs"
            >
              <Download className="size-3.5 text-gold-antique" aria-hidden="true" />
              <span>Add to Calendar (.ics)</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-sandalwood-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-linen transition-colors shadow-2xs"
            >
              <Share2 className="size-3.5 text-ink-muted" aria-hidden="true" />
              <span>{copied ? "Copied!" : "Copy Details"}</span>
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
