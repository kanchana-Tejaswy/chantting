-- Migration 0021: SMARAN Satsang 2.0 Community Experience
-- Tables: satsang_discussions, satsang_discussion_replies, satsang_bookmarks,
-- satsang_events, satsang_event_rsvps, group_japa_sessions, group_japa_participants,
-- satsang_resources, satsang_reports, user_blocks.
-- Plus room topic/category enhancements and profile community visibility.

-- 1. Enhance public.rooms with category, topic, and language
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS topic TEXT NOT NULL DEFAULT 'krishna_consciousness',
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en';

-- 2. Enhance public.profiles with community fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS devotional_interests TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS community_visibility TEXT NOT NULL DEFAULT 'members_only'
    CHECK (community_visibility IN ('public', 'members_only', 'private'));

-- 3. Devotional Discussions & Q&A
CREATE TABLE IF NOT EXISTS public.satsang_discussions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  content TEXT NOT NULL CHECK (char_length(btrim(content)) BETWEEN 5 AND 5000),
  topic TEXT NOT NULL DEFAULT 'spiritual_questions' CHECK (
    topic IN (
      'spiritual_questions',
      'personal_realizations',
      'gita_discussions',
      'bhakti_philosophy',
      'beginner_guidance',
      'general'
    )
  ),
  reply_count INTEGER NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
  helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0),
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reported', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS satsang_discussions_room_idx
  ON public.satsang_discussions (room_id, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS satsang_discussions_topic_idx
  ON public.satsang_discussions (topic, created_at DESC) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS satsang_discussions_author_idx
  ON public.satsang_discussions (author_id);

CREATE TABLE IF NOT EXISTS public.satsang_discussion_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.satsang_discussions(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_reply_id UUID REFERENCES public.satsang_discussion_replies(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(btrim(content)) BETWEEN 2 AND 2500),
  is_helpful BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reported', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS satsang_replies_discussion_idx
  ON public.satsang_discussion_replies (discussion_id, created_at ASC);
CREATE INDEX IF NOT EXISTS satsang_replies_author_idx
  ON public.satsang_discussion_replies (author_id);

-- Reply count trigger
CREATE OR REPLACE FUNCTION private.sync_discussion_reply_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.satsang_discussions
    SET reply_count = reply_count + 1, updated_at = now()
    WHERE id = NEW.discussion_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.satsang_discussions
    SET reply_count = GREATEST(0, reply_count - 1), updated_at = now()
    WHERE id = OLD.discussion_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS satsang_replies_count_trigger ON public.satsang_discussion_replies;
CREATE TRIGGER satsang_replies_count_trigger
  AFTER INSERT OR DELETE ON public.satsang_discussion_replies
  FOR EACH ROW EXECUTE FUNCTION private.sync_discussion_reply_count();

-- 4. Bookmarks
CREATE TABLE IF NOT EXISTS public.satsang_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('discussion', 'resource')),
  item_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT satsang_bookmarks_unique UNIQUE (user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS satsang_bookmarks_user_idx
  ON public.satsang_bookmarks (user_id, created_at DESC);

-- 5. Scheduled Satsang Events
CREATE TABLE IF NOT EXISTS public.satsang_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 140),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 2000),
  topic TEXT NOT NULL DEFAULT 'spiritual_gathering',
  event_date TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 10 AND 480),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  location_info TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
  participant_count INTEGER NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS satsang_events_date_idx
  ON public.satsang_events (event_date ASC, status);
CREATE INDEX IF NOT EXISTS satsang_events_room_idx
  ON public.satsang_events (room_id) WHERE room_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.satsang_event_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.satsang_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'going' CHECK (status IN ('going', 'interested', 'not_attending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT satsang_event_rsvps_unique UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS satsang_event_rsvps_event_idx
  ON public.satsang_event_rsvps (event_id, status);
CREATE INDEX IF NOT EXISTS satsang_event_rsvps_user_idx
  ON public.satsang_event_rsvps (user_id);

-- Event RSVP count trigger
CREATE OR REPLACE FUNCTION private.sync_event_participant_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'going' THEN
    UPDATE public.satsang_events
    SET participant_count = participant_count + 1, updated_at = now()
    WHERE id = NEW.event_id;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status != 'going' AND NEW.status = 'going' THEN
      UPDATE public.satsang_events
      SET participant_count = participant_count + 1, updated_at = now()
      WHERE id = NEW.event_id;
    ELSIF OLD.status = 'going' AND NEW.status != 'going' THEN
      UPDATE public.satsang_events
      SET participant_count = GREATEST(0, participant_count - 1), updated_at = now()
      WHERE id = NEW.event_id;
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'going' THEN
    UPDATE public.satsang_events
    SET participant_count = GREATEST(0, participant_count - 1), updated_at = now()
    WHERE id = OLD.event_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS satsang_event_rsvps_count_trigger ON public.satsang_event_rsvps;
CREATE TRIGGER satsang_event_rsvps_count_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.satsang_event_rsvps
  FOR EACH ROW EXECUTE FUNCTION private.sync_event_participant_count();

-- 6. Group Japa — Collective Devotional Practice
CREATE TABLE IF NOT EXISTS public.group_japa_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 140),
  intention TEXT CHECK (intention IS NULL OR char_length(intention) <= 500),
  scheduled_start TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes BETWEEN 5 AND 240),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'completed', 'cancelled')),
  target_round_aspiration INTEGER CHECK (target_round_aspiration IS NULL OR target_round_aspiration BETWEEN 1 AND 64),
  participant_count INTEGER NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS group_japa_sessions_start_idx
  ON public.group_japa_sessions (scheduled_start ASC, status);

CREATE TABLE IF NOT EXISTS public.group_japa_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.group_japa_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'active', 'completed', 'left')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT group_japa_participants_unique UNIQUE (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS group_japa_participants_session_idx
  ON public.group_japa_participants (session_id, status);

-- Group Japa count trigger
CREATE OR REPLACE FUNCTION private.sync_group_japa_participant_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.group_japa_sessions
    SET participant_count = participant_count + 1, updated_at = now()
    WHERE id = NEW.session_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.group_japa_sessions
    SET participant_count = GREATEST(0, participant_count - 1), updated_at = now()
    WHERE id = OLD.session_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS group_japa_participants_count_trigger ON public.group_japa_participants;
CREATE TRIGGER group_japa_participants_count_trigger
  AFTER INSERT OR DELETE ON public.group_japa_participants
  FOR EACH ROW EXECUTE FUNCTION private.sync_group_japa_participant_count();

-- 7. Devotional Resources
CREATE TABLE IF NOT EXISTS public.satsang_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  contributor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 5 AND 3000),
  topic TEXT NOT NULL DEFAULT 'bhakti_philosophy',
  resource_type TEXT NOT NULL DEFAULT 'reflection' CHECK (
    resource_type IN ('reflection', 'study_notes', 'kirtan_reference', 'lecture_summary', 'article')
  ),
  external_url TEXT CHECK (external_url IS NULL OR external_url ~* '^https?://[a-z0-9.-]+'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS satsang_resources_topic_idx
  ON public.satsang_resources (topic, created_at DESC);

-- 8. Community Moderation & Safety
CREATE TABLE IF NOT EXISTS public.satsang_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('discussion', 'reply', 'resource', 'user')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 100),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'action_taken')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  action_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS satsang_reports_status_idx
  ON public.satsang_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_blocks_unique UNIQUE (blocker_id, blocked_id),
  CONSTRAINT user_blocks_no_self CHECK (blocker_id != blocked_id)
);

CREATE INDEX IF NOT EXISTS user_blocks_blocker_idx
  ON public.user_blocks (blocker_id);

-- 9. Row-Level Security (RLS) Enablement
ALTER TABLE public.satsang_discussions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_discussion_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_event_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_japa_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_japa_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satsang_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

-- 10. RLS Policies

-- satsang_discussions
CREATE POLICY satsang_discussions_select ON public.satsang_discussions
  FOR SELECT TO authenticated, anon
  USING (
    status != 'hidden'
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
    )
  );

CREATE POLICY satsang_discussions_insert ON public.satsang_discussions
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
    )
  );

CREATE POLICY satsang_discussions_update ON public.satsang_discussions
  FOR UPDATE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  )
  WITH CHECK (
    author_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

CREATE POLICY satsang_discussions_delete ON public.satsang_discussions
  FOR DELETE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

-- satsang_discussion_replies
CREATE POLICY satsang_replies_select ON public.satsang_discussion_replies
  FOR SELECT TO authenticated, anon
  USING (
    status != 'hidden'
    AND EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id
      AND (
        d.room_id IS NULL
        OR (SELECT private.is_room_member(d.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = d.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

CREATE POLICY satsang_replies_insert ON public.satsang_discussion_replies
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id AND NOT d.is_locked AND d.status != 'hidden'
      AND (
        d.room_id IS NULL
        OR (SELECT private.is_room_member(d.room_id))
      )
    )
  );

CREATE POLICY satsang_replies_update ON public.satsang_discussion_replies
  FOR UPDATE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id AND d.author_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    author_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id AND d.author_id = (SELECT auth.uid())
    )
  );

CREATE POLICY satsang_replies_delete ON public.satsang_discussion_replies
  FOR DELETE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id AND d.room_id IS NOT NULL AND (SELECT private.is_room_admin(d.room_id))
    )
  );

-- satsang_bookmarks
CREATE POLICY satsang_bookmarks_owner ON public.satsang_bookmarks
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- satsang_events
CREATE POLICY satsang_events_select ON public.satsang_events
  FOR SELECT TO authenticated, anon
  USING (
    room_id IS NULL
    OR (SELECT private.is_room_member(room_id))
    OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
  );

CREATE POLICY satsang_events_insert ON public.satsang_events
  FOR INSERT TO authenticated
  WITH CHECK (
    host_id = (SELECT auth.uid())
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_admin(room_id))
    )
  );

CREATE POLICY satsang_events_update ON public.satsang_events
  FOR UPDATE TO authenticated
  USING (
    host_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  )
  WITH CHECK (
    host_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

CREATE POLICY satsang_events_delete ON public.satsang_events
  FOR DELETE TO authenticated
  USING (
    host_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

-- satsang_event_rsvps
CREATE POLICY satsang_event_rsvps_select ON public.satsang_event_rsvps
  FOR SELECT TO authenticated
  USING (TRUE);

CREATE POLICY satsang_event_rsvps_owner ON public.satsang_event_rsvps
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- group_japa_sessions
CREATE POLICY group_japa_sessions_select ON public.group_japa_sessions
  FOR SELECT TO authenticated, anon
  USING (
    room_id IS NULL
    OR (SELECT private.is_room_member(room_id))
    OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
  );

CREATE POLICY group_japa_sessions_insert ON public.group_japa_sessions
  FOR INSERT TO authenticated
  WITH CHECK (
    creator_id = (SELECT auth.uid())
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
    )
  );

CREATE POLICY group_japa_sessions_update ON public.group_japa_sessions
  FOR UPDATE TO authenticated
  USING (
    creator_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  )
  WITH CHECK (
    creator_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

-- group_japa_participants (respects privacy: strictly participation status, never exposes private counts)
CREATE POLICY group_japa_participants_select ON public.group_japa_participants
  FOR SELECT TO authenticated
  USING (TRUE);

CREATE POLICY group_japa_participants_owner ON public.group_japa_participants
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- satsang_resources
CREATE POLICY satsang_resources_select ON public.satsang_resources
  FOR SELECT TO authenticated, anon
  USING (
    room_id IS NULL
    OR (SELECT private.is_room_member(room_id))
    OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
  );

CREATE POLICY satsang_resources_insert ON public.satsang_resources
  FOR INSERT TO authenticated
  WITH CHECK (
    contributor_id = (SELECT auth.uid())
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
    )
  );

CREATE POLICY satsang_resources_update ON public.satsang_resources
  FOR UPDATE TO authenticated
  USING (
    contributor_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  )
  WITH CHECK (
    contributor_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

CREATE POLICY satsang_resources_delete ON public.satsang_resources
  FOR DELETE TO authenticated
  USING (
    contributor_id = (SELECT auth.uid())
    OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
  );

-- satsang_reports
CREATE POLICY satsang_reports_insert ON public.satsang_reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (SELECT auth.uid()));

CREATE POLICY satsang_reports_select_own ON public.satsang_reports
  FOR SELECT TO authenticated
  USING (reporter_id = (SELECT auth.uid()));

-- user_blocks
CREATE POLICY user_blocks_owner ON public.user_blocks
  FOR ALL TO authenticated
  USING (blocker_id = (SELECT auth.uid()))
  WITH CHECK (blocker_id = (SELECT auth.uid()));

-- 11. GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.satsang_discussions,
  public.satsang_discussion_replies,
  public.satsang_bookmarks,
  public.satsang_events,
  public.satsang_event_rsvps,
  public.group_japa_sessions,
  public.group_japa_participants,
  public.satsang_resources,
  public.satsang_reports,
  public.user_blocks
TO authenticated;

GRANT SELECT ON
  public.satsang_discussions,
  public.satsang_discussion_replies,
  public.satsang_events,
  public.group_japa_sessions,
  public.satsang_resources
TO anon;
