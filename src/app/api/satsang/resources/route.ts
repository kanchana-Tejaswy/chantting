import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createResourceInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import type { SatsangResource } from "@/lib/satsang/types";

export async function GET(request: Request) {
  const supabase = await createClient();
  const url = new URL(request.url);
  const topic = url.searchParams.get("topic");
  const resourceType = url.searchParams.get("type");

  let query = supabase
    .from("satsang_resources")
    .select(`
      id,
      room_id,
      contributor_id,
      title,
      description,
      topic,
      resource_type,
      external_url,
      created_at,
      contributor:profiles!satsang_resources_contributor_id_fkey(display_name, avatar_url),
      room:rooms!satsang_resources_room_id_fkey(name, slug)
    `)
    .order("created_at", { ascending: false })
    .limit(30);

  if (topic) {
    query = query.eq("topic", topic);
  }

  if (resourceType) {
    query = query.eq("resource_type", resourceType);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const resources: SatsangResource[] = (data ?? []).map((row: any) => ({
    id: row.id,
    room_id: row.room_id,
    room_name: row.room?.name ?? null,
    contributor_id: row.contributor_id,
    contributor_name: row.contributor?.display_name ?? "Devotee",
    contributor_avatar: row.contributor?.avatar_url ?? null,
    title: row.title,
    description: row.description,
    topic: row.topic,
    resource_type: row.resource_type,
    external_url: row.external_url,
    created_at: row.created_at,
  }));

  return NextResponse.json({ resources });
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
    bucket: "satsang_resource_create",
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

  const parsed = createResourceInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid resource content." },
      { status: 400 }
    );
  }

  const insertRes = await supabase
    .from("satsang_resources")
    .insert({
      room_id: parsed.data.roomId ?? null,
      contributor_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      topic: parsed.data.topic,
      resource_type: parsed.data.resourceType,
      external_url: parsed.data.externalUrl ?? null,
    })
    .select("id, title, resource_type, created_at")
    .single();

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  revalidatePath("/rooms");

  return NextResponse.json({ resource: insertRes.data }, { status: 201 });
}
