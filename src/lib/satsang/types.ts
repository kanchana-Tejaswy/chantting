export type DiscussionTopic =
  | "spiritual_questions"
  | "personal_realizations"
  | "gita_discussions"
  | "bhakti_philosophy"
  | "beginner_guidance"
  | "general";

export const DISCUSSION_TOPICS: { id: DiscussionTopic; label: string; description: string }[] = [
  {
    id: "spiritual_questions",
    label: "Spiritual Q&A",
    description: "Inquiries on sadhana, devotion, and spiritual challenges.",
  },
  {
    id: "personal_realizations",
    label: "Devotional Realizations",
    description: "Reflections from daily remembrance and holy name meditation.",
  },
  {
    id: "gita_discussions",
    label: "Bhagavad Gītā Study",
    description: "Exploring slokas, purports, and life applications of the Gita.",
  },
  {
    id: "bhakti_philosophy",
    label: "Bhakti Philosophy",
    description: "Gaudiya philosophy, acharyas' commentaries, and Vaishnava tenets.",
  },
  {
    id: "beginner_guidance",
    label: "Beginner Guidance",
    description: "Helpful, gentle answers for newcomers starting their japa journey.",
  },
  {
    id: "general",
    label: "General Satsang",
    description: "Devotional fellowship and respectful spiritual association.",
  },
];

export type CommunityCategory =
  | "krishna_consciousness"
  | "nama_japa"
  | "gita_study"
  | "bhakti_philosophy"
  | "beginner_friendly"
  | "devotional_experiences"
  | "kirtan_and_bhajan"
  | "general";

export const COMMUNITY_CATEGORIES: { id: CommunityCategory; label: string }[] = [
  { id: "krishna_consciousness", label: "Krishna Consciousness" },
  { id: "nama_japa", label: "Nāma Japa" },
  { id: "gita_study", label: "Bhagavad Gītā Discussions" },
  { id: "bhakti_philosophy", label: "Bhakti Philosophy" },
  { id: "beginner_friendly", label: "Beginner Friendly" },
  { id: "devotional_experiences", label: "Devotional Experiences" },
  { id: "kirtan_and_bhajan", label: "Bhajan & Kirtan" },
  { id: "general", label: "General Communities" },
];

export interface SatsangDiscussion {
  id: string;
  room_id: string | null;
  room_name?: string | null;
  room_slug?: string | null;
  author_id: string;
  author_name: string;
  author_avatar?: string | null;
  title: string;
  content: string;
  topic: DiscussionTopic;
  reply_count: number;
  helpful_count: number;
  is_pinned: boolean;
  is_locked: boolean;
  status: "active" | "reported" | "hidden";
  is_bookmarked?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SatsangDiscussionReply {
  id: string;
  discussion_id: string;
  author_id: string;
  author_name: string;
  author_avatar?: string | null;
  parent_reply_id: string | null;
  content: string;
  is_helpful: boolean;
  status: "active" | "reported" | "hidden";
  created_at: string;
  updated_at: string;
}

export interface SatsangEvent {
  id: string;
  room_id: string | null;
  room_name?: string | null;
  room_slug?: string | null;
  host_id: string;
  host_name: string;
  host_avatar?: string | null;
  title: string;
  description: string | null;
  topic: string;
  event_date: string;
  duration_minutes: number;
  timezone: string;
  location_info: string | null;
  status: "scheduled" | "in_progress" | "completed" | "cancelled";
  participant_count: number;
  my_rsvp?: "going" | "interested" | "not_attending" | null;
  created_at: string;
}

export interface GroupJapaSession {
  id: string;
  room_id: string | null;
  room_name?: string | null;
  room_slug?: string | null;
  creator_id: string;
  creator_name: string;
  creator_avatar?: string | null;
  title: string;
  intention: string | null;
  scheduled_start: string;
  duration_minutes: number;
  status: "scheduled" | "active" | "completed" | "cancelled";
  target_round_aspiration: number | null;
  participant_count: number;
  is_participating?: boolean;
  created_at: string;
}

export interface SatsangResource {
  id: string;
  room_id: string | null;
  room_name?: string | null;
  contributor_id: string;
  contributor_name: string;
  contributor_avatar?: string | null;
  title: string;
  description: string;
  topic: string;
  resource_type: "reflection" | "study_notes" | "kirtan_reference" | "lecture_summary" | "article";
  external_url: string | null;
  is_bookmarked?: boolean;
  created_at: string;
}

export interface DevoteePublicProfile {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  timezone: string;
  preferred_language: string;
  devotional_interests: string[];
  community_visibility: "public" | "members_only" | "private";
  created_at: string;
}
