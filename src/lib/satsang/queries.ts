import { createClient } from "@/lib/supabase/server";
import { isMissingSchemaError } from "@/lib/sadhana/queries";
import type { RoomMemberRole, RoomShareMode, RoomVisibility } from "@/lib/rooms/analytics";
import type {
  SatsangDiscussion,
  SatsangEvent,
  GroupJapaSession,
  SatsangResource,
  DiscussionTopic,
} from "./types";

export interface SatsangRoomItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  visibility: RoomVisibility;
  owner_id: string;
  default_daily_goal: number | null;
  topic: string;
  category: string;
  language: string;
  host_name: string;
  member_count: number;
  last_activity_at?: string;
  created_at: string;
  membershipRole?: RoomMemberRole | null;
  shareProgressMode?: RoomShareMode | null;
}

export type SatsangHomeLoadResult =
  | { status: "schema_not_ready"; detail: string }
  | { status: "error"; message: string }
  | {
      status: "ready";
      user: { id: string; email: string | null; displayName: string; avatarUrl?: string | null } | null;
      myRooms: SatsangRoomItem[];
      publicRooms: SatsangRoomItem[];
      featuredRooms: SatsangRoomItem[];
      recentDiscussions: SatsangDiscussion[];
      upcomingEvents: SatsangEvent[];
      groupJapaSessions: GroupJapaSession[];
      recentResources: SatsangResource[];
    };

export async function loadSatsangHomeData(): Promise<SatsangHomeLoadResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userSummary: { id: string; email: string | null; displayName: string; avatarUrl?: string | null } | null =
    null;

  if (user) {
    const profileRes = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    userSummary = {
      id: user.id,
      email: user.email ?? null,
      displayName: profileRes.data?.display_name ?? user.email ?? "Devotee",
      avatarUrl: profileRes.data?.avatar_url ?? null,
    };
  }

  // 1. Fetch Rooms with Host Profiles
  let roomsRes = await supabase
    .from("rooms")
    .select(`
      id,
      slug,
      name,
      description,
      visibility,
      owner_id,
      default_daily_goal,
      topic,
      category,
      language,
      is_archived,
      created_at,
      owner:profiles!rooms_owner_id_fkey(display_name)
    `)
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(100);

  let rawRooms = roomsRes.data as any[] | null;
  if (roomsRes.error) {
    // If newer Satsang columns are missing on the remote table, fallback gracefully to base rooms schema
    const fallbackRoomsRes = await supabase
      .from("rooms")
      .select(`
        id,
        slug,
        name,
        description,
        visibility,
        owner_id,
        default_daily_goal,
        is_archived,
        created_at,
        owner:profiles!rooms_owner_id_fkey(display_name)
      `)
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(100);

    if (fallbackRoomsRes.error) {
      if (isMissingSchemaError(fallbackRoomsRes.error)) {
        return { status: "schema_not_ready", detail: fallbackRoomsRes.error.message };
      }
      return { status: "error", message: fallbackRoomsRes.error.message };
    }
    rawRooms = fallbackRoomsRes.data as any[] | null;
  }

  // Count members per room
  const memberCountsMap = new Map<string, number>();
  const countRes = await supabase
    .from("room_memberships")
    .select("room_id");

  if (countRes.data) {
    for (const m of countRes.data) {
      memberCountsMap.set(m.room_id, (memberCountsMap.get(m.room_id) ?? 0) + 1);
    }
  }

  // Map user memberships
  const membershipMap = new Map<string, { role: RoomMemberRole; share: RoomShareMode }>();
  if (user) {
    const memRes = await supabase
      .from("room_memberships")
      .select("room_id, role, share_progress_mode")
      .eq("user_id", user.id);

    if (memRes.data) {
      for (const row of memRes.data) {
        membershipMap.set(row.room_id, {
          role: row.role as RoomMemberRole,
          share: row.share_progress_mode as RoomShareMode,
        });
      }
    }
  }

  const allRooms: SatsangRoomItem[] = (rawRooms ?? []).map((r: any) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    visibility: r.visibility,
    owner_id: r.owner_id,
    default_daily_goal: r.default_daily_goal,
    topic: r.topic ?? "krishna_consciousness",
    category: r.category ?? "general",
    language: r.language ?? "en",
    host_name: r.owner?.display_name ?? "Devotee Host",
    member_count: memberCountsMap.get(r.id) ?? 1,
    created_at: r.created_at,
  }));

  const myRooms: SatsangRoomItem[] = [];
  const publicRooms: SatsangRoomItem[] = [];

  for (const r of allRooms) {
    const mem = membershipMap.get(r.id);
    if (mem) {
      myRooms.push({
        ...r,
        membershipRole: mem.role,
        shareProgressMode: mem.share,
      });
    } else if (r.visibility === "public") {
      publicRooms.push(r);
    }
  }

  // Featured rooms: Top public rooms by member count
  const featuredRooms = [...publicRooms]
    .sort((a, b) => b.member_count - a.member_count)
    .slice(0, 3);

  // 2. Fetch Recent Discussions
  const discRes = await supabase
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
    .limit(10);

  const bookmarkedSet = new Set<string>();
  if (user && discRes.data && discRes.data.length > 0) {
    const bmRes = await supabase
      .from("satsang_bookmarks")
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_type", "discussion");

    if (bmRes.data) {
      for (const b of bmRes.data) {
        bookmarkedSet.add(b.item_id);
      }
    }
  }

  const recentDiscussions: SatsangDiscussion[] = (discRes.data ?? []).map((row: any) => ({
    id: row.id,
    room_id: row.room_id,
    room_name: row.room?.name ?? null,
    room_slug: row.room?.slug ?? null,
    author_id: row.author_id,
    author_name: row.author?.display_name ?? "Devotee",
    author_avatar: row.author?.avatar_url ?? null,
    title: row.title,
    content: row.content,
    topic: row.topic as DiscussionTopic,
    reply_count: row.reply_count,
    helpful_count: row.helpful_count,
    is_pinned: row.is_pinned,
    is_locked: row.is_locked,
    status: row.status,
    is_bookmarked: bookmarkedSet.has(row.id),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  // 3. Fetch Upcoming Events
  const eventsRes = await supabase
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
    .order("event_date", { ascending: true })
    .limit(6);

  const rsvpMap = new Map<string, "going" | "interested" | "not_attending">();
  if (user && eventsRes.data && eventsRes.data.length > 0) {
    const rsvpRes = await supabase
      .from("satsang_event_rsvps")
      .select("event_id, status")
      .eq("user_id", user.id);

    if (rsvpRes.data) {
      for (const r of rsvpRes.data) {
        rsvpMap.set(r.event_id, r.status as any);
      }
    }
  }

  const upcomingEvents: SatsangEvent[] = (eventsRes.data ?? []).map((row: any) => ({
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

  // 4. Fetch Group Japa Sessions
  const japaRes = await supabase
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
    .limit(6);

  const participatingSet = new Set<string>();
  if (user && japaRes.data && japaRes.data.length > 0) {
    const pRes = await supabase
      .from("group_japa_participants")
      .select("session_id")
      .eq("user_id", user.id);

    if (pRes.data) {
      for (const p of pRes.data) {
        participatingSet.add(p.session_id);
      }
    }
  }

  const groupJapaSessions: GroupJapaSession[] = (japaRes.data ?? []).map((row: any) => ({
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

  // 5. Fetch Resources
  const resRes = await supabase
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
    .limit(6);

  const resourceBookmarkSet = new Set<string>();
  if (user && resRes.data && resRes.data.length > 0) {
    const resIds = resRes.data.map((r) => r.id);
    const bmRes = await supabase
      .from("satsang_bookmarks")
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_type", "resource")
      .in("item_id", resIds);

    if (bmRes.data) {
      for (const b of bmRes.data) {
        resourceBookmarkSet.add(b.item_id);
      }
    }
  }

  const recentResources: SatsangResource[] = (resRes.data ?? []).map((row: any) => ({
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
    is_bookmarked: resourceBookmarkSet.has(row.id),
    created_at: row.created_at,
  }));

  return {
    status: "ready",
    user: userSummary,
    myRooms,
    publicRooms,
    featuredRooms,
    recentDiscussions,
    upcomingEvents,
    groupJapaSessions,
    recentResources,
  };
}
