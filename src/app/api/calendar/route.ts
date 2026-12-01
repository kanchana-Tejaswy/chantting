import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  generateMonthCalendar,
  parseIsoDateParts,
} from "@/lib/calendar/vaishnava-calendar";
import { getLocalDateString, shiftIsoDate } from "@/lib/sadhana/stats";
import type { MonthCalendarData, SatsangCommunityEventBrief } from "@/lib/calendar/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const now = new Date();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userTz = "Asia/Kolkata";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.timezone) {
      userTz = profile.timezone;
    }
  }

  const clientTz = searchParams.get("timezone")?.trim();
  const timezone = clientTz || userTz;
  const todayStr = getLocalDateString(timezone, now);
  const todayParts = parseIsoDateParts(todayStr);

  const yearParam = Number.parseInt(searchParams.get("year") ?? "", 10);
  const monthParam = Number.parseInt(searchParams.get("month") ?? "", 10);

  const year = !Number.isNaN(yearParam) && yearParam >= 2020 && yearParam <= 2040
    ? yearParam
    : todayParts.year;

  const month = !Number.isNaN(monthParam) && monthParam >= 1 && monthParam <= 12
    ? monthParam
    : todayParts.month;

  // Generate baseline astronomical calendar data
  const calendarData: MonthCalendarData = generateMonthCalendar(year, month, todayStr);

  const startDate = calendarData.days[0]?.date ?? `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = calendarData.days[calendarData.days.length - 1]?.date ?? `${year}-${String(month).padStart(2, "0")}-31`;

  // Overlay Personal Sādhana Chanting Data if authenticated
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
      // Non-blocking sadhana sync failure
    }
  }

  // Overlay Community Satsang Events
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
          : getLocalDateString(timezone, parsedEvDate);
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
    // Non-blocking satsang event sync failure
  }

  return NextResponse.json(
    { calendar: calendarData },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    }
  );
}
