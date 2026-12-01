import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";
import { createClient } from "@/lib/supabase/server";
import {
  generateMonthCalendar,
  parseIsoDateParts,
} from "@/lib/calendar/vaishnava-calendar";
import { getLocalDateString, shiftIsoDate } from "@/lib/sadhana/stats";
import type { MonthCalendarData, SatsangCommunityEventBrief } from "@/lib/calendar/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vaishnava Calendar & Panchang · SMARAN — स्मरण",
  description:
    "Explore the sacred Vaishnava calendar, Ekadashi fasting schedules, holy festival appearances, daily Japa Sādhana progress, and community Satsang gatherings in Sri Vrindavan Dham.",
};

export default async function CalendarPage() {
  const now = new Date();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userSummary: { displayName: string; email?: string | null; avatarUrl?: string | null } | null = null;
  let userTimezone = "Asia/Kolkata";

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, avatar_url, timezone")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      userSummary = {
        displayName: profile.display_name || "Devotee",
        email: user.email,
        avatarUrl: profile.avatar_url,
      };
      if (profile.timezone) {
        userTimezone = profile.timezone;
      }
    }
  }

  const todayStr = getLocalDateString(userTimezone, now);
  const { year: currentYear, month: currentMonth } = parseIsoDateParts(todayStr);
  const calendarData: MonthCalendarData = generateMonthCalendar(currentYear, currentMonth, todayStr);

  const startDate = calendarData.days[0]?.date ?? `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`;
  const endDate = calendarData.days[calendarData.days.length - 1]?.date ?? `${currentYear}-${String(currentMonth).padStart(2, "0")}-31`;

  // Pre-fetch Sādhana Chanting Data for current user
  if (user) {
    try {
      const { data: sadhanaRows } = await supabase
        .from("daily_sadhana")
        .select("sadhana_date, completed_rounds, effective_daily_target, target_met, policy_applied, pending_balance")
        .eq("user_id", user.id)
        .gte("sadhana_date", startDate)
        .lte("sadhana_date", endDate);

      if (sadhanaRows && sadhanaRows.length > 0) {
        const sadhanaMap = new Map(
          sadhanaRows.map((row) => [
            row.sadhana_date,
            {
              completed_rounds: row.completed_rounds,
              target_rounds: row.effective_daily_target,
              target_met: row.target_met,
              policy_applied: row.policy_applied,
              pending_balance: row.pending_balance,
            },
          ])
        );

        for (const day of calendarData.days) {
          const s = sadhanaMap.get(day.date);
          if (s) {
            day.sadhana = s;
          }
        }
      }
    } catch {
      // Non-blocking
    }
  }

  // Pre-fetch Satsang Community Events
  try {
    const { data: eventRows } = await supabase
      .from("satsang_events")
      .select(`
        id,
        room_id,
        title,
        topic,
        event_date,
        duration_minutes,
        location_info,
        participant_count,
        room:rooms(name, slug)
      `)
      .gte("event_date", `${shiftIsoDate(startDate, -1)}T00:00:00Z`)
      .lte("event_date", `${shiftIsoDate(endDate, 1)}T23:59:59Z`)
      .order("event_date", { ascending: true });

    if (eventRows && eventRows.length > 0) {
      const eventsByDate = new Map<string, SatsangCommunityEventBrief[]>();

      for (const ev of eventRows) {
        const parsedEvDate = new Date(ev.event_date);
        const dateKey = Number.isNaN(parsedEvDate.getTime())
          ? ev.event_date.split("T")[0]
          : getLocalDateString(userTimezone, parsedEvDate);
        if (!dateKey || dateKey < startDate || dateKey > endDate) continue;

        const brief: SatsangCommunityEventBrief = {
          id: ev.id,
          room_id: ev.room_id,
          room_name: (ev.room as any)?.name ?? null,
          room_slug: (ev.room as any)?.slug ?? null,
          title: ev.title,
          topic: ev.topic,
          event_date: ev.event_date,
          duration_minutes: ev.duration_minutes,
          location_info: ev.location_info,
          participant_count: ev.participant_count,
        };

        const existing = eventsByDate.get(dateKey) ?? [];
        existing.push(brief);
        eventsByDate.set(dateKey, existing);
      }

      for (const day of calendarData.days) {
        const evs = eventsByDate.get(day.date);
        if (evs && evs.length > 0) {
          day.satsangEvents = evs;
        }
      }
    }
  } catch {
    // Non-blocking
  }

  return (
    <AppShell pageTitle="Calendar" userSummary={userSummary}>
      <CalendarWorkspace initialCalendarData={calendarData} />
    </AppShell>
  );
}
