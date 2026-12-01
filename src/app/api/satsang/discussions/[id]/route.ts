import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import type { SatsangDiscussion, SatsangDiscussionReply } from "@/lib/satsang/types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: dRow, error: dError } = await supabase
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
    .eq("id", id)
    .single();

  if (dError || !dRow) {
    return NextResponse.json({ error: "Discussion not found." }, { status: 404 });
  }

  const { data: rRows, error: rError } = await supabase
    .from("satsang_discussion_replies")
    .select(`
      id,
      discussion_id,
      author_id,
      parent_reply_id,
      content,
      is_helpful,
      status,
      created_at,
      updated_at,
      author:profiles!satsang_discussion_replies_author_id_fkey(display_name, avatar_url)
    `)
    .eq("discussion_id", id)
    .neq("status", "hidden")
    .order("created_at", { ascending: true });

  if (rError) {
    return NextResponse.json({ error: rError.message }, { status: 400 });
  }

  const discussion: SatsangDiscussion = {
    id: dRow.id,
    room_id: dRow.room_id,
    room_name: (dRow as any).room?.name ?? null,
    room_slug: (dRow as any).room?.slug ?? null,
    author_id: dRow.author_id,
    author_name: (dRow as any).author?.display_name ?? "Devotee",
    author_avatar: (dRow as any).author?.avatar_url ?? null,
    title: dRow.title,
    content: dRow.content,
    topic: dRow.topic as any,
    reply_count: dRow.reply_count,
    helpful_count: dRow.helpful_count,
    is_pinned: dRow.is_pinned,
    is_locked: dRow.is_locked,
    status: dRow.status as any,
    created_at: dRow.created_at,
    updated_at: dRow.updated_at,
  };

  const replies: SatsangDiscussionReply[] = (rRows ?? []).map((row: any) => ({
    id: row.id,
    discussion_id: row.discussion_id,
    author_id: row.author_id,
    author_name: row.author?.display_name ?? "Devotee",
    author_avatar: row.author?.avatar_url ?? null,
    parent_reply_id: row.parent_reply_id,
    content: row.content,
    is_helpful: row.is_helpful,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return NextResponse.json({ discussion, replies });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rateLimited = enforceApiRateLimit({
    request,
    bucket: "satsang_discussion_delete",
    userId: user.id,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  const deleteRes = await supabase
    .from("satsang_discussions")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (deleteRes.error) {
    return NextResponse.json({ error: deleteRes.error.message }, { status: 400 });
  }

  if (!deleteRes.data) {
    return NextResponse.json(
      { error: "Discussion not found or permission denied." },
      { status: 403 }
    );
  }

  revalidatePath("/rooms");
  return NextResponse.json({ deleted: true });
}
