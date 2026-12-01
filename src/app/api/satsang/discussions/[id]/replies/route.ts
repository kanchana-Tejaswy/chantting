import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createReplyInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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
    bucket: "satsang_reply_create",
    userId: user.id,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createReplyInputSchema.safeParse({
    ...(typeof body === "object" && body !== null ? body : {}),
    discussionId: id,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid reply content." },
      { status: 400 }
    );
  }

  // Pre-check discussion state and bidirectional block
  const { data: dRow } = await supabase
    .from("satsang_discussions")
    .select("author_id, is_locked, status")
    .eq("id", id)
    .maybeSingle();

  if (!dRow || dRow.status === "hidden") {
    return NextResponse.json({ error: "Discussion not found." }, { status: 404 });
  }

  if (dRow.is_locked) {
    return NextResponse.json({ error: "This discussion is closed to new replies." }, { status: 403 });
  }

  if (dRow.author_id !== user.id) {
    const { data: blockRow } = await supabase
      .from("user_blocks")
      .select("id")
      .or(`and(blocker_id.eq.${user.id},blocked_id.eq.${dRow.author_id}),and(blocker_id.eq.${dRow.author_id},blocked_id.eq.${user.id})`)
      .maybeSingle();

    if (blockRow) {
      return NextResponse.json(
        { error: "Devotee interaction restricted by community blocking policy." },
        { status: 403 }
      );
    }
  }

  const insertRes = await supabase
    .from("satsang_discussion_replies")
    .insert({
      discussion_id: id,
      author_id: user.id,
      parent_reply_id: parsed.data.parentReplyId ?? null,
      content: parsed.data.content,
    })
    .select(`
      id,
      discussion_id,
      author_id,
      parent_reply_id,
      content,
      is_helpful,
      created_at,
      author:profiles!satsang_discussion_replies_author_id_fkey(display_name, avatar_url)
    `)
    .single();

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  revalidatePath("/rooms");

  return NextResponse.json({ reply: insertRes.data }, { status: 201 });
}
