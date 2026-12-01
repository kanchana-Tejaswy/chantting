import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createDiscussionInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import type { DiscussionTopic, SatsangDiscussion } from "@/lib/satsang/types";

export async function GET(request: Request) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const topic = url.searchParams.get("topic") as DiscussionTopic | null;
  const roomId = url.searchParams.get("roomId");
  const search = url.searchParams.get("search")?.trim().toLowerCase();
  const limit = Math.min(Number.parseInt(url.searchParams.get("limit") ?? "30", 10), 100);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("satsang_discussions")
    .select(`
      id,
      room_id,
      author_id,
      title,
      content,
      topic,
      reply_count,
      helpful_count,
      is_pinned,
      is_locked,
      status,
      created_at,
      updated_at,
      author:profiles!satsang_discussions_author_id_fkey(display_name, avatar_url),
      room:rooms!satsang_discussions_room_id_fkey(name, slug)
    `)
    .neq("status", "hidden")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (topic && topic !== "general") {
    query = query.eq("topic", topic);
  }

  if (roomId) {
    query = query.eq("room_id", roomId);
  }

  if (search) {
    query = query.ilike("title", `%${search}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Fetch bookmarks if user is authenticated
  const bookmarkedSet = new Set<string>();
  if (user && data && data.length > 0) {
    const ids = data.map((d) => d.id);
    const bmRes = await supabase
      .from("satsang_bookmarks")
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_type", "discussion")
      .in("item_id", ids);

    if (bmRes.data) {
      for (const b of bmRes.data) {
        bookmarkedSet.add(b.item_id);
      }
    }
  }

  const discussions: SatsangDiscussion[] = (data ?? []).map((row: any) => ({
    id: row.id,
    room_id: row.room_id,
    room_name: row.room?.name ?? null,
    room_slug: row.room?.slug ?? null,
    author_id: row.author_id,
    author_name: row.author?.display_name ?? "Devotee",
    author_avatar: row.author?.avatar_url ?? null,
    title: row.title,
    content: row.content,
    topic: row.topic,
    reply_count: row.reply_count,
    helpful_count: row.helpful_count,
    is_pinned: row.is_pinned,
    is_locked: row.is_locked,
    status: row.status,
    is_bookmarked: bookmarkedSet.has(row.id),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return NextResponse.json({ discussions });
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
    bucket: "satsang_discussion_create",
    userId: user.id,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createDiscussionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid discussion content." },
      { status: 400 }
    );
  }

  const insertRes = await supabase
    .from("satsang_discussions")
    .insert({
      room_id: parsed.data.roomId ?? null,
      author_id: user.id,
      title: parsed.data.title,
      content: parsed.data.content,
      topic: parsed.data.topic,
    })
    .select("id, title, topic, created_at")
    .single();

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  revalidatePath("/rooms");
  if (parsed.data.roomId) {
    revalidatePath(`/rooms`);
  }

  return NextResponse.json({ discussion: insertRes.data }, { status: 201 });
}
