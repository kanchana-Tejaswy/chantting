import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toggleBookmarkSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ bookmarks: [] });
  }

  const { data, error } = await supabase
    .from("satsang_bookmarks")
    .select("id, item_type, item_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ bookmarks: data ?? [] });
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
    bucket: "satsang_bookmark_toggle",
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

  const parsed = toggleBookmarkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bookmark input." }, { status: 400 });
  }

  if (parsed.data.bookmarked) {
    const insertRes = await supabase.from("satsang_bookmarks").upsert(
      {
        user_id: user.id,
        item_type: parsed.data.itemType,
        item_id: parsed.data.itemId,
      },
      { onConflict: "user_id,item_type,item_id" }
    );
    if (insertRes.error) {
      return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
    }
  } else {
    const deleteRes = await supabase
      .from("satsang_bookmarks")
      .delete()
      .eq("user_id", user.id)
      .eq("item_type", parsed.data.itemType)
      .eq("item_id", parsed.data.itemId);

    if (deleteRes.error) {
      return NextResponse.json({ error: deleteRes.error.message }, { status: 400 });
    }
  }

  revalidatePath("/rooms");
  return NextResponse.json({ success: true, bookmarked: parsed.data.bookmarked });
}
