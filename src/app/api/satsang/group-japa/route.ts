import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createGroupJapaInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import type { GroupJapaSession } from "@/lib/satsang/types";

export async function GET(request: Request) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const roomId = url.searchParams.get("roomId");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("group_japa_sessions")
    .select(`
      id,
      room_id,
      creator_id,
      title,
      intention,
      scheduled_start,
      duration_minutes,
      status,
      target_round_aspiration,
      participant_count,
      created_at,
      creator:profiles!group_japa_sessions_creator_id_fkey(display_name, avatar_url),
      room:rooms!group_japa_sessions_room_id_fkey(name, slug)
    `)
    .order("scheduled_start", { ascending: true })
    .limit(30);

  if (roomId) {
    query = query.eq("room_id", roomId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const participatingSet = new Set<string>();
  if (user && data && data.length > 0) {
    const ids = data.map((s) => s.id);
    const pRes = await supabase
      .from("group_japa_participants")
      .select("session_id")
      .eq("user_id", user.id)
      .in("session_id", ids);

    if (pRes.data) {
      for (const p of pRes.data) {
        participatingSet.add(p.session_id);
      }
    }
  }

  const sessions: GroupJapaSession[] = (data ?? []).map((row: any) => ({
    id: row.id,
    room_id: row.room_id,
    room_name: row.room?.name ?? null,
    room_slug: row.room?.slug ?? null,
    creator_id: row.creator_id,
    creator_name: row.creator?.display_name ?? "Devotee",
    creator_avatar: row.creator?.avatar_url ?? null,
    title: row.title,
    intention: row.intention,
    scheduled_start: row.scheduled_start,
    duration_minutes: row.duration_minutes,
    status: row.status,
    target_round_aspiration: row.target_round_aspiration,
    participant_count: row.participant_count,
    is_participating: participatingSet.has(row.id),
    created_at: row.created_at,
  }));

  return NextResponse.json({ sessions });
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
    bucket: "satsang_japa_create",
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

  const parsed = createGroupJapaInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid gathering parameters." },
      { status: 400 }
    );
  }

  const insertRes = await supabase
    .from("group_japa_sessions")
    .insert({
      room_id: parsed.data.roomId ?? null,
      creator_id: user.id,
      title: parsed.data.title,
      intention: parsed.data.intention || null,
      scheduled_start: parsed.data.scheduledStart,
      duration_minutes: parsed.data.durationMinutes,
      target_round_aspiration: parsed.data.targetRoundAspiration ?? null,
    })
    .select("id, title, scheduled_start")
    .single();

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  // Auto-register creator as participant
  await supabase.from("group_japa_participants").insert({
    session_id: insertRes.data.id,
    user_id: user.id,
    status: "registered",
  });

  revalidatePath("/rooms");

  return NextResponse.json({ session: insertRes.data }, { status: 201 });
}
