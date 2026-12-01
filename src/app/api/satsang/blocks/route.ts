import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { blockUserInputSchema } from "@/lib/satsang/validation";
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
    bucket: "satsang_user_block",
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

  const parsed = blockUserInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid block input." }, { status: 400 });
  }

  if (parsed.data.targetUserId === user.id) {
    return NextResponse.json({ error: "You cannot block yourself." }, { status: 400 });
  }

  if (parsed.data.action === "block") {
    const insertRes = await supabase.from("user_blocks").upsert(
      {
        blocker_id: user.id,
        blocked_id: parsed.data.targetUserId,
      },
      { onConflict: "blocker_id,blocked_id" }
    );
    if (insertRes.error) {
      return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
    }
  } else {
    const deleteRes = await supabase
      .from("user_blocks")
      .delete()
      .eq("blocker_id", user.id)
      .eq("blocked_id", parsed.data.targetUserId);

    if (deleteRes.error) {
      return NextResponse.json({ error: deleteRes.error.message }, { status: 400 });
    }
  }

  revalidatePath("/rooms");

  return NextResponse.json({ success: true, action: parsed.data.action });
}
