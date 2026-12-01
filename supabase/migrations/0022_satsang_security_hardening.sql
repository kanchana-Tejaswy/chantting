-- Migration 0022: SMARAN Satsang 2.0 Security Hardening & Access Control
-- Remediates Critical & High-Priority Vulnerabilities identified in post-implementation audit:
-- 1. Reply Content Integrity: Disallows authors editing others' replies; protects is_helpful; adds RPC toggle_discussion_reply_helpful.
-- 2. Discussion System Fields: Protects is_pinned, is_locked, reply_count, helpful_count, status from arbitrary author manipulation.
-- 3. Private Room Isolation: Restricts event RSVPs and group Japa participation to room members.
-- 4. User Blocking Enforcement: Bidirectional content suppression in discussions, replies, resources, events, and Japa; prevents blocked users from replying.
-- 5. Moderation Reports: Grants room admins SELECT access to reports.

-- ============================================================================
-- 1. BIDIRECTIONAL BLOCKING HELPER
-- ============================================================================

CREATE OR REPLACE FUNCTION private.is_blocked_bidirectional(p_target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_blocks b
    WHERE (b.blocker_id = (SELECT auth.uid()) AND b.blocked_id = p_target_user_id)
       OR (b.blocker_id = p_target_user_id AND b.blocked_id = (SELECT auth.uid()))
  );
$$;

REVOKE ALL ON FUNCTION private.is_blocked_bidirectional(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_blocked_bidirectional(UUID) TO authenticated;

-- ============================================================================
-- 2. PROTECT DISCUSSION SYSTEM FIELDS
-- ============================================================================

CREATE OR REPLACE FUNCTION private.protect_discussion_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
BEGIN
  -- Check if user is room admin (if room discussion)
  IF OLD.room_id IS NOT NULL AND private.is_room_admin(OLD.room_id) THEN
    v_is_admin := TRUE;
  END IF;

  -- Protect author_id
  IF NEW.author_id != OLD.author_id THEN
    RAISE EXCEPTION 'Cannot change discussion author' USING ERRCODE = '42501';
  END IF;

  -- Protect room_id
  IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
    RAISE EXCEPTION 'Cannot transfer discussion to another room' USING ERRCODE = '42501';
  END IF;

  -- Protect reply_count (must be updated via sync trigger)
  IF NEW.reply_count IS DISTINCT FROM OLD.reply_count AND current_setting('satsang.internal_count_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'reply_count is managed by system triggers' USING ERRCODE = '42501';
  END IF;

  -- Protect helpful_count (must be updated via helpful function)
  IF NEW.helpful_count IS DISTINCT FROM OLD.helpful_count AND current_setting('satsang.internal_helpful_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'helpful_count is managed by system functions' USING ERRCODE = '42501';
  END IF;

  -- Protect is_pinned: only room admin can pin discussions
  IF NEW.is_pinned IS DISTINCT FROM OLD.is_pinned AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Only room administrators can pin discussions' USING ERRCODE = '42501';
  END IF;

  -- Protect is_locked: only room admin can lock discussions
  IF NEW.is_locked IS DISTINCT FROM OLD.is_locked AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Only room administrators can lock discussions' USING ERRCODE = '42501';
  END IF;

  -- Protect status: only room admin or internal calls can change status from active
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT v_is_admin AND current_setting('satsang.internal_status_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Only administrators can alter discussion status' USING ERRCODE = '42501';
  END IF;

  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_discussions_protect_system_fields ON public.satsang_discussions;
CREATE TRIGGER satsang_discussions_protect_system_fields
  BEFORE UPDATE ON public.satsang_discussions
  FOR EACH ROW EXECUTE FUNCTION private.protect_discussion_system_fields();

-- Update sync_discussion_reply_count to set internal bypass flag
CREATE OR REPLACE FUNCTION private.sync_discussion_reply_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('satsang.internal_count_call', 'true', true);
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

-- ============================================================================
-- 3. REPLY CONTENT INTEGRITY & HELPFUL ANSWER RPC
-- ============================================================================

-- Trigger to prevent reply tampering and protect is_helpful
CREATE OR REPLACE FUNCTION private.prevent_direct_reply_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Prevent author from modifying discussion_id or author_id
  IF NEW.discussion_id != OLD.discussion_id THEN
    RAISE EXCEPTION 'Cannot transfer reply to another discussion' USING ERRCODE = '42501';
  END IF;
  IF NEW.author_id != OLD.author_id THEN
    RAISE EXCEPTION 'Cannot change reply author' USING ERRCODE = '42501';
  END IF;

  -- Protect is_helpful from direct client updates
  IF NEW.is_helpful IS DISTINCT FROM OLD.is_helpful AND current_setting('satsang.internal_helpful_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'is_helpful can only be designated through the official toggle_discussion_reply_helpful function' USING ERRCODE = '42501';
  END IF;

  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_replies_protect_fields ON public.satsang_discussion_replies;
CREATE TRIGGER satsang_replies_protect_fields
  BEFORE UPDATE ON public.satsang_discussion_replies
  FOR EACH ROW EXECUTE FUNCTION private.prevent_direct_reply_tampering();

-- Dedicated RPC function for helpful answers with full verification
CREATE OR REPLACE FUNCTION public.toggle_discussion_reply_helpful(
  p_reply_id UUID,
  p_is_helpful BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_reply RECORD;
  v_disc RECORD;
  v_helpful_count INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- Fetch reply
  SELECT * INTO v_reply
  FROM public.satsang_discussion_replies
  WHERE id = p_reply_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reply not found' USING ERRCODE = 'P0002';
  END IF;

  -- Fetch parent discussion
  SELECT * INTO v_disc
  FROM public.satsang_discussions
  WHERE id = v_reply.discussion_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent discussion not found' USING ERRCODE = 'P0002';
  END IF;

  -- Requirement: Only discussion author or room admin can designate helpful answer
  IF v_disc.author_id != v_user_id AND NOT (v_disc.room_id IS NOT NULL AND private.is_room_admin(v_disc.room_id)) THEN
    RAISE EXCEPTION 'Only the discussion author or room admin can designate helpful answers' USING ERRCODE = '42501';
  END IF;

  -- Requirement: A devotee cannot mark their own reply as helpful
  IF v_reply.author_id = v_user_id THEN
    RAISE EXCEPTION 'You cannot mark your own reply as helpful' USING ERRCODE = '42501';
  END IF;

  -- Update reply is_helpful under privileged internal flag
  PERFORM set_config('satsang.internal_helpful_call', 'true', true);
  UPDATE public.satsang_discussion_replies
  SET is_helpful = p_is_helpful, updated_at = now()
  WHERE id = p_reply_id;

  -- Recompute and update helpful_count on discussion
  SELECT COUNT(*)::INTEGER INTO v_helpful_count
  FROM public.satsang_discussion_replies
  WHERE discussion_id = v_disc.id AND is_helpful = TRUE;

  UPDATE public.satsang_discussions
  SET helpful_count = v_helpful_count, updated_at = now()
  WHERE id = v_disc.id;

  RETURN jsonb_build_object(
    'success', true,
    'reply_id', p_reply_id,
    'discussion_id', v_disc.id,
    'is_helpful', p_is_helpful,
    'helpful_count', v_helpful_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_discussion_reply_helpful(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_discussion_reply_helpful(UUID, BOOLEAN) TO authenticated;

-- Replace satsang_replies_update policy: Only author can update their own reply content
DROP POLICY IF EXISTS satsang_replies_update ON public.satsang_discussion_replies;
CREATE POLICY satsang_replies_update ON public.satsang_discussion_replies
  FOR UPDATE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
  )
  WITH CHECK (
    author_id = (SELECT auth.uid())
  );

-- ============================================================================
-- 4. PRIVATE ROOM PARTICIPATION & ENUMERATION PROTECTION
-- ============================================================================

-- Protect participant_count on events
CREATE OR REPLACE FUNCTION private.protect_event_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.participant_count IS DISTINCT FROM OLD.participant_count AND current_setting('satsang.internal_count_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'participant_count is managed by system triggers' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_events_protect_system_fields ON public.satsang_events;
CREATE TRIGGER satsang_events_protect_system_fields
  BEFORE UPDATE ON public.satsang_events
  FOR EACH ROW EXECUTE FUNCTION private.protect_event_system_fields();

-- Update sync_event_participant_count with internal count flag
CREATE OR REPLACE FUNCTION private.sync_event_participant_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('satsang.internal_count_call', 'true', true);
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

-- Protect participant_count on group japa sessions
CREATE OR REPLACE FUNCTION private.protect_group_japa_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.participant_count IS DISTINCT FROM OLD.participant_count AND current_setting('satsang.internal_count_call', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'participant_count is managed by system triggers' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS group_japa_sessions_protect_system_fields ON public.group_japa_sessions;
CREATE TRIGGER group_japa_sessions_protect_system_fields
  BEFORE UPDATE ON public.group_japa_sessions
  FOR EACH ROW EXECUTE FUNCTION private.protect_group_japa_system_fields();

-- Update sync_group_japa_participant_count with internal count flag
CREATE OR REPLACE FUNCTION private.sync_group_japa_participant_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('satsang.internal_count_call', 'true', true);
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

-- Event RSVPs: Restrict SELECT and INSERT to members for private rooms
DROP POLICY IF EXISTS satsang_event_rsvps_select ON public.satsang_event_rsvps;
CREATE POLICY satsang_event_rsvps_select ON public.satsang_event_rsvps
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.satsang_events e
      WHERE e.id = event_id
      AND (
        e.room_id IS NULL
        OR (SELECT private.is_room_member(e.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = e.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS satsang_event_rsvps_owner ON public.satsang_event_rsvps;
DROP POLICY IF EXISTS satsang_event_rsvps_insert ON public.satsang_event_rsvps;
CREATE POLICY satsang_event_rsvps_insert ON public.satsang_event_rsvps
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.satsang_events e
      WHERE e.id = event_id
      AND (
        e.room_id IS NULL
        OR (SELECT private.is_room_member(e.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = e.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS satsang_event_rsvps_update ON public.satsang_event_rsvps;
CREATE POLICY satsang_event_rsvps_update ON public.satsang_event_rsvps
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.satsang_events e
      WHERE e.id = event_id
      AND (
        e.room_id IS NULL
        OR (SELECT private.is_room_member(e.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = e.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.satsang_events e
      WHERE e.id = event_id
      AND (
        e.room_id IS NULL
        OR (SELECT private.is_room_member(e.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = e.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS satsang_event_rsvps_delete ON public.satsang_event_rsvps;
CREATE POLICY satsang_event_rsvps_delete ON public.satsang_event_rsvps
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Group Japa Participants: Restrict SELECT and INSERT to members for private rooms
DROP POLICY IF EXISTS group_japa_participants_select ON public.group_japa_participants;
CREATE POLICY group_japa_participants_select ON public.group_japa_participants
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_japa_sessions s
      WHERE s.id = session_id
      AND (
        s.room_id IS NULL
        OR (SELECT private.is_room_member(s.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = s.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS group_japa_participants_owner ON public.group_japa_participants;
DROP POLICY IF EXISTS group_japa_participants_insert ON public.group_japa_participants;
CREATE POLICY group_japa_participants_insert ON public.group_japa_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_japa_sessions s
      WHERE s.id = session_id
      AND (
        s.room_id IS NULL
        OR (SELECT private.is_room_member(s.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = s.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS group_japa_participants_update ON public.group_japa_participants;
CREATE POLICY group_japa_participants_update ON public.group_japa_participants
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_japa_sessions s
      WHERE s.id = session_id
      AND (
        s.room_id IS NULL
        OR (SELECT private.is_room_member(s.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = s.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_japa_sessions s
      WHERE s.id = session_id
      AND (
        s.room_id IS NULL
        OR (SELECT private.is_room_member(s.room_id))
        OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = s.room_id AND r.visibility = 'public' AND NOT r.is_archived)
      )
    )
  );

DROP POLICY IF EXISTS group_japa_participants_delete ON public.group_japa_participants;
CREATE POLICY group_japa_participants_delete ON public.group_japa_participants
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ============================================================================
-- 5. USER BLOCKING ENFORCEMENT ACROSS ALL SATSANG TABLES
-- ============================================================================

-- Discussions: Exclude content from blocked users
DROP POLICY IF EXISTS satsang_discussions_select ON public.satsang_discussions;
CREATE POLICY satsang_discussions_select ON public.satsang_discussions
  FOR SELECT TO authenticated, anon
  USING (
    status != 'hidden'
    AND (
      (SELECT auth.uid()) IS NULL
      OR NOT (SELECT private.is_blocked_bidirectional(author_id))
    )
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
    )
  );

-- Replies SELECT: Exclude replies from blocked users
DROP POLICY IF EXISTS satsang_replies_select ON public.satsang_discussion_replies;
CREATE POLICY satsang_replies_select ON public.satsang_discussion_replies
  FOR SELECT TO authenticated, anon
  USING (
    status != 'hidden'
    AND (
      (SELECT auth.uid()) IS NULL
      OR NOT (SELECT private.is_blocked_bidirectional(author_id))
    )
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

-- Replies INSERT: Prevent blocked users from replying to discussions authored by blocker
DROP POLICY IF EXISTS satsang_replies_insert ON public.satsang_discussion_replies;
CREATE POLICY satsang_replies_insert ON public.satsang_discussion_replies
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.satsang_discussions d
      WHERE d.id = discussion_id AND NOT d.is_locked AND d.status != 'hidden'
      AND NOT (SELECT private.is_blocked_bidirectional(d.author_id))
      AND (
        d.room_id IS NULL
        OR (SELECT private.is_room_member(d.room_id))
      )
    )
  );

-- Resources SELECT: Exclude resources from blocked users
DROP POLICY IF EXISTS satsang_resources_select ON public.satsang_resources;
CREATE POLICY satsang_resources_select ON public.satsang_resources
  FOR SELECT TO authenticated, anon
  USING (
    (
      (SELECT auth.uid()) IS NULL
      OR NOT (SELECT private.is_blocked_bidirectional(contributor_id))
    )
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
    )
  );

-- Events SELECT: Exclude events from blocked hosts
DROP POLICY IF EXISTS satsang_events_select ON public.satsang_events;
CREATE POLICY satsang_events_select ON public.satsang_events
  FOR SELECT TO authenticated, anon
  USING (
    (
      (SELECT auth.uid()) IS NULL
      OR NOT (SELECT private.is_blocked_bidirectional(host_id))
    )
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
    )
  );

-- Group Japa SELECT: Exclude sessions from blocked creators
DROP POLICY IF EXISTS group_japa_sessions_select ON public.group_japa_sessions;
CREATE POLICY group_japa_sessions_select ON public.group_japa_sessions
  FOR SELECT TO authenticated, anon
  USING (
    (
      (SELECT auth.uid()) IS NULL
      OR NOT (SELECT private.is_blocked_bidirectional(creator_id))
    )
    AND (
      room_id IS NULL
      OR (SELECT private.is_room_member(room_id))
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id AND r.visibility = 'public' AND NOT r.is_archived)
    )
  );

-- Moderation Reports: Allow room admins/owners to view reports
DROP POLICY IF EXISTS satsang_reports_select_own ON public.satsang_reports;
DROP POLICY IF EXISTS satsang_reports_select_moderator ON public.satsang_reports;
CREATE POLICY satsang_reports_select_moderator ON public.satsang_reports
  FOR SELECT TO authenticated
  USING (
    reporter_id = (SELECT auth.uid())
    OR (reviewed_by = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.room_memberships rm
      WHERE rm.user_id = (SELECT auth.uid()) AND rm.role IN ('owner', 'admin')
    )
  );
