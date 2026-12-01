import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createEventInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import type { SatsangEvent } from "@/lib/satsang/types";

export async function GET(request: Request) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const roomId = url.searchParams.get("roomId");
  const upcomingOnly = url.searchParams.get("upcoming") !== "false";

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("satsang_events")
    .select(`
      id,
      room_id,
      host_id,
      title,
      description,
      topic,
      event_date,
      duration_minutes,
      timezone,
      location_info,
      status,
      participant_count,
      created_at,
      host:profiles!satsang_events_host_id_fkey(display_name, avatar_url),
      room:rooms!satsang_events_room_id_fkey(name, slug)
    `)
    .order("event_date", { ascending: true });

  if (upcomingOnly) {
    query = query.gte("event_date", new Date().toISOString());
  }

  if (roomId) {
    query = query.eq("room_id", roomId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Fetch current user RSVPs
  const rsvpMap = new Map<string, "going" | "interested" | "not_attending">();
  if (user && data && data.length > 0) {
    const ids = data.map((e) => e.id);
    const rsvpRes = await supabase
      .from("satsang_event_rsvps")
      .select("event_id, status")
      .eq("user_id", user.id)
      .in("event_id", ids);

    if (rsvpRes.data) {
      for (const r of rsvpRes.data) {
        rsvpMap.set(r.event_id, r.status as any);
      }
    }
  }

  const events: SatsangEvent[] = (data ?? []).map((row: any) => ({
    id: row.id,
    room_id: row.room_id,
    room_name: row.room?.name ?? null,
    room_slug: row.room?.slug ?? null,
    host_id: row.host_id,
    host_name: row.host?.display_name ?? "Devotee Host",
    host_avatar: row.host?.avatar_url ?? null,
    title: row.title,
    description: row.description,
    topic: row.topic,
    event_date: row.event_date,
    duration_minutes: row.duration_minutes,
    timezone: row.timezone,
    location_info: row.location_info,
    status: row.status,
    participant_count: row.participant_count,
    my_rsvp: rsvpMap.get(row.id) ?? null,
    created_at: row.created_at,
  }));

  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rateLimited = enforceApiRateLimit({
    request,
    bucket: "satsang_event_create",
    userId: user.id,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createEventInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid event details." },
      { status: 400 }
    );
  }

  const insertRes = await supabase
    .from("satsang_events")
    .insert({
      room_id: parsed.data.roomId ?? null,
      host_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      topic: parsed.data.topic,
      event_date: parsed.data.eventDate,
      duration_minutes: parsed.data.durationMinutes,
      timezone: parsed.data.timezone,
      location_info: parsed.data.locationInfo || null,
    })
    .select("id, title, event_date")
    .single();

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  // Auto RSVP creator as "going"
  await supabase.from("satsang_event_rsvps").insert({
    event_id: insertRes.data.id,
    user_id: user.id,
    status: "going",
  });

  revalidatePath("/rooms");

  return NextResponse.json({ event: insertRes.data }, { status: 201 });
}
