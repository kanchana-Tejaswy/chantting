import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { joinGroupJapaInputSchema } from "@/lib/satsang/validation";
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
    bucket: "satsang_japa_join",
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

  const parsed = joinGroupJapaInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid participation details." }, { status: 400 });
  }

  // Pre-check private room membership
  const { data: sessionRow, error: sessionErr } = await supabase
    .from("group_japa_sessions")
    .select("room_id")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();

  if (sessionErr || !sessionRow) {
    return NextResponse.json({ error: "Gathering not found." }, { status: 404 });
  }

  if (sessionRow.room_id) {
    const { data: roomRow } = await supabase
      .from("rooms")
      .select("visibility, is_archived")
      .eq("id", sessionRow.room_id)
      .maybeSingle();

    if (roomRow && roomRow.visibility === "private") {
      const { data: memRow } = await supabase
        .from("room_memberships")
        .select("id")
        .eq("room_id", sessionRow.room_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!memRow) {
        return NextResponse.json(
          { error: "Only members of this private community can participate in this gathering." },
          { status: 403 }
        );
      }
    }
  }

  if (parsed.data.status === "left") {
    const deleteRes = await supabase
      .from("group_japa_participants")
      .delete()
      .eq("session_id", parsed.data.sessionId)
      .eq("user_id", user.id);

    if (deleteRes.error) {
      return NextResponse.json({ error: deleteRes.error.message }, { status: 400 });
    }

    revalidatePath("/rooms");
    return NextResponse.json({ success: true, participating: false });
  }

  const upsertRes = await supabase
    .from("group_japa_participants")
    .upsert(
      {
        session_id: parsed.data.sessionId,
        user_id: user.id,
        status: parsed.data.status,
      },
      { onConflict: "session_id,user_id" }
    )
    .select("status")
    .single();

  if (upsertRes.error) {
    return NextResponse.json({ error: upsertRes.error.message }, { status: 400 });
  }

  revalidatePath("/rooms");
  return NextResponse.json({ success: true, participating: true, status: upsertRes.data.status });
}
