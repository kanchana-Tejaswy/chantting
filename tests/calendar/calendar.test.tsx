import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { mockUsePathname } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(() => "/calendar"),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

import { AppShell } from "@/components/layout/app-shell";
import {
  calculateTithiForDate,
  formatIsoDate,
  generateMonthCalendar,
  getFestivalsForDate,
  isoDateToUtcMidnight,
  parseIsoDateParts,
} from "@/lib/calendar/vaishnava-calendar";
import { getLocalDateString } from "@/lib/sadhana/stats";
import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";
import { MonthGrid } from "@/components/calendar/month-grid";
import { UpcomingAgenda } from "@/components/calendar/upcoming-agenda";
import { DayDetailDialog } from "@/components/calendar/day-detail-dialog";
import { PanchangHero } from "@/components/calendar/panchang-hero";

describe("SMARAN — Vaishnava Calendar & Panchang Feature Suite", () => {
  it("calculates accurate Tithi, Paksha, and Vedic Month", () => {
    const testDate = new Date("2026-08-16T00:00:00Z"); // Janmashtami
    const tithi = calculateTithiForDate(testDate);

    expect(tithi.tithiNumber).toBeGreaterThanOrEqual(1);
    expect(tithi.tithiNumber).toBeLessThanOrEqual(15);
    expect(tithi.tithiName).toBeTruthy();
    expect(tithi.tithiDevanagari).toBeTruthy();
    expect(["shukla", "krishna"]).toContain(tithi.paksha);
    expect(tithi.vedicMonth).toBeTruthy();
    expect(tithi.presidingDeity).toBeTruthy();
  });

  it("identifies canonical festivals and Ekadashis", () => {
    const janmashtami = getFestivalsForDate("2026-08-16");
    expect(janmashtami.length).toBeGreaterThan(0);
    expect(janmashtami[0]!.title).toContain("Janmashtami");
    expect(janmashtami[0]!.fastingType).toBe("fast_till_midnight");

    const nirjala = getFestivalsForDate("2026-05-26");
    expect(nirjala.length).toBeGreaterThan(0);
    expect(nirjala[0]!.title).toContain("Nirjala");
    expect(nirjala[0]!.fastingType).toBe("nirjala");
  });

  it("generates a complete 35 or 42 day month calendar grid with today panchang", () => {
    const calendar = generateMonthCalendar(2026, 8, "2026-08-16");

    expect(calendar.year).toBe(2026);
    expect(calendar.month).toBe(8);
    expect(calendar.monthName).toBe("August 2026");
    expect([35, 42]).toContain(calendar.days.length);

    // Verify day 16 (Janmashtami)
    const day16 = calendar.days.find((d) => d.date === "2026-08-16");
    expect(day16).toBeDefined();
    expect(day16?.isCurrentMonth).toBe(true);
    expect(day16?.isToday).toBe(true);
    expect(day16?.isMajorFestival).toBe(true);

    // Verify next Ekadashi calculation
    expect(calendar.todayPanchang).toBeDefined();
    expect(calendar.todayPanchang.nextEkadashi).toBeDefined();
  });

  it("renders PanchangHero and MonthGrid static markup with sacred styling", () => {
    const calendar = generateMonthCalendar(2026, 11, "2026-11-30");

    const heroHtml = renderToStaticMarkup(
      <PanchangHero todayPanchang={calendar.todayPanchang} />
    );
    expect(heroHtml).toContain("DAIVA PANCHANG");
    expect(heroHtml).toContain("पंचांग");
    expect(heroHtml).toContain("Presiding Transcendental Deity");

    const gridHtml = renderToStaticMarkup(
      <MonthGrid days={calendar.days} onSelectDay={() => {}} filter="all" />
    );
    expect(gridHtml).toContain("Sunday");
    expect(gridHtml).toContain("Monday");
    expect(gridHtml).toContain("रवि");
    expect(gridHtml).toContain("शनि");
  });

  it("renders UpcomingAgenda with chronological list of fasts", () => {
    const calendar = generateMonthCalendar(2026, 12, "2026-12-01");

    const agendaHtml = renderToStaticMarkup(
      <UpcomingAgenda days={calendar.days} onSelectDay={() => {}} filter="all" />
    );
    expect(agendaHtml).toContain("Utpanna Ekadashi");
    expect(agendaHtml).toContain("Mokshada Ekadashi");
  });

  it("renders DayDetailDialog with full modal semantics, fasting rules and ics export", () => {
    const calendar = generateMonthCalendar(2026, 8, "2026-08-16");
    const janmashtamiDay = calendar.days.find((d) => d.date === "2026-08-16")!;

    const dialogHtml = renderToStaticMarkup(
      <DayDetailDialog day={janmashtamiDay} onClose={() => {}} />
    );
    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain("Sri Krishna Janmashtami");
    expect(dialogHtml).toContain("Add to Calendar (.ics)");
  });

  it("integrates Calendar into AppShell navigation on desktop and mobile", () => {
    const html = renderToStaticMarkup(
      <AppShell pageTitle="Calendar">
        <div>Calendar View</div>
      </AppShell>
    );

    expect(html).toContain('aria-label="Primary navigation"');
    expect(html).toContain('aria-label="Mobile navigation"');
    expect(html).toContain('href="/calendar"');
    expect(html).toContain(">Calendar<");
    expect(html).toContain(">DṚṢṬI<");
    expect(html).toContain(">Japa<");
    expect(html).toContain(">Lakshya<");
    expect(html).toContain(">Satsang<");
  });

  it("handles UTC/local-date boundaries, midnight rollovers, and DST without shifting dates", () => {
    // 1. Civil date parsing never shifts under UTC-negative offsets
    expect(parseIsoDateParts("2026-08-16")).toEqual({ year: 2026, month: 8, day: 16 });
    const utcMid = isoDateToUtcMidnight("2026-08-16");
    expect(utcMid.toISOString()).toBe("2026-08-16T00:00:00.000Z");

    // 2. Midnight UTC vs Asia/Kolkata (Hyderabad & Chennai) vs America/New_York
    const nycMidnightBoundary = new Date("2026-12-31T19:00:00Z"); // 2027-01-01 00:30 IST, 2026-12-31 14:00 EST
    expect(getLocalDateString("Asia/Kolkata", nycMidnightBoundary)).toBe("2027-01-01");
    expect(getLocalDateString("America/New_York", nycMidnightBoundary)).toBe("2026-12-31");

    // 3. DST spring-forward and fall-back in America/New_York
    const dstSpring = new Date("2026-03-08T07:30:00Z"); // 03:30 EDT (after 2am jump)
    expect(getLocalDateString("America/New_York", dstSpring)).toBe("2026-03-08");
    const dstFall = new Date("2026-11-01T05:30:00Z"); // 01:30 EDT / 00:30 EST
    expect(getLocalDateString("America/New_York", dstFall)).toBe("2026-11-01");

    // 4. PanchangHero, DayDetailDialog, and UpcomingAgenda render exact civil date (timeZone: UTC)
    const calendar = generateMonthCalendar(2026, 8, "2026-08-16");
    const aug16 = calendar.days.find((d) => d.date === "2026-08-16")!;

    const heroHtml = renderToStaticMarkup(
      <PanchangHero todayPanchang={calendar.todayPanchang} />
    );
    expect(heroHtml).toContain("August 16, 2026");

    const dialogHtml = renderToStaticMarkup(
      <DayDetailDialog day={aug16} onClose={() => {}} />
    );
    expect(dialogHtml).toContain("August 16, 2026");

    const agendaHtml = renderToStaticMarkup(
      <UpcomingAgenda days={[aug16]} onSelectDay={() => {}} filter="all" />
    );
    expect(agendaHtml).toContain("Aug");
    expect(agendaHtml).toContain("16");
  });
});
