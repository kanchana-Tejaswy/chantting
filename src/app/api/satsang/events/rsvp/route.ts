import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { rsvpEventInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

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
    bucket: "satsang_event_rsvp",
    userId: user.id,
    limit: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = rsvpEventInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid RSVP details." }, { status: 400 });
  }

  // Pre-check private room membership
  const { data: eventRow, error: eventErr } = await supabase
    .from("satsang_events")
    .select("room_id")
    .eq("id", parsed.data.eventId)
    .maybeSingle();

  if (eventErr || !eventRow) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  if (eventRow.room_id) {
    const { data: roomRow } = await supabase
      .from("rooms")
      .select("visibility, is_archived")
      .eq("id", eventRow.room_id)
      .maybeSingle();

    if (roomRow && roomRow.visibility === "private") {
      const { data: memRow } = await supabase
        .from("room_memberships")
        .select("id")
        .eq("room_id", eventRow.room_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!memRow) {
        return NextResponse.json(
          { error: "Only members of this private community can RSVP to this gathering." },
          { status: 403 }
        );
      }
    }
  }

  const upsertRes = await supabase
    .from("satsang_event_rsvps")
    .upsert(
      {
        event_id: parsed.data.eventId,
        user_id: user.id,
        status: parsed.data.status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "event_id,user_id" }
    )
    .select("status")
    .single();

  if (upsertRes.error) {
    return NextResponse.json({ error: upsertRes.error.message }, { status: 400 });
  }

  revalidatePath("/rooms");

  return NextResponse.json({ success: true, status: upsertRes.data.status });
}
