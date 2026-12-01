-- Migration 0023: SMARAN Satsang 2.0 Database Privilege Hardening & Moderator Authorization
-- Resolves direct-SQL GUC authorization bypass and database privilege gaps:
-- 1. Phase 1: Replaces client-settable GUCs (satsang.internal_*) with PostgreSQL column-level privilege revocations.
-- 2. Phase 2: Moderator report authorization (room-scoped report review, protection against reporter/target tampering, status transitions).
-- 3. Phase 3: Hidden discussion visibility for authors and authorized room moderators while keeping hidden content suppressed for ordinary users and blocked users.

-- ============================================================================
-- 1. PHASE 1: DATABASE PRIVILEGE ENFORCEMENT & GUC REMOVAL
-- ============================================================================

-- 1.1 Revoke table-level UPDATE from authenticated role on tables with restricted fields
REVOKE UPDATE ON public.satsang_discussion_replies FROM authenticated;
REVOKE UPDATE ON public.satsang_discussions FROM authenticated;
REVOKE UPDATE ON public.satsang_events FROM authenticated;
REVOKE UPDATE ON public.group_japa_sessions FROM authenticated;
REVOKE UPDATE, DELETE ON public.satsang_reports FROM authenticated;

-- 1.2 Grant column-level UPDATE ONLY on permitted user-editable content columns
GRANT UPDATE (content, parent_reply_id) ON public.satsang_discussion_replies TO authenticated;
GRANT UPDATE (title, content, topic) ON public.satsang_discussions TO authenticated;
GRANT UPDATE (title, description, topic, event_date, duration_minutes, timezone, location_info) ON public.satsang_events TO authenticated;
GRANT UPDATE (title, intention, scheduled_start, duration_minutes, target_round_aspiration) ON public.group_japa_sessions TO authenticated;
GRANT UPDATE (status, action_notes) ON public.satsang_reports TO authenticated;

-- 1.3 Replace triggers to remove all GUC dependence (satsang.internal_*)
CREATE OR REPLACE FUNCTION private.prevent_direct_reply_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.discussion_id != OLD.discussion_id THEN
    RAISE EXCEPTION 'Cannot transfer reply to another discussion' USING ERRCODE = '42501';
  END IF;
  IF NEW.author_id != OLD.author_id THEN
    RAISE EXCEPTION 'Cannot change reply author' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_replies_protect_fields ON public.satsang_discussion_replies;
CREATE TRIGGER satsang_replies_protect_fields
  BEFORE UPDATE ON public.satsang_discussion_replies
  FOR EACH ROW EXECUTE FUNCTION private.prevent_direct_reply_tampering();

CREATE OR REPLACE FUNCTION private.protect_discussion_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.author_id != OLD.author_id THEN
    RAISE EXCEPTION 'Cannot change discussion author' USING ERRCODE = '42501';
  END IF;
  IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
    RAISE EXCEPTION 'Cannot transfer discussion to another room' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_discussions_protect_system_fields ON public.satsang_discussions;
CREATE TRIGGER satsang_discussions_protect_system_fields
  BEFORE UPDATE ON public.satsang_discussions
  FOR EACH ROW EXECUTE FUNCTION private.protect_discussion_system_fields();

-- Clean sync_discussion_reply_count: No GUCs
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

-- Clean toggle_discussion_reply_helpful: No GUCs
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

  SELECT * INTO v_reply
  FROM public.satsang_discussion_replies
  WHERE id = p_reply_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reply not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_disc
  FROM public.satsang_discussions
  WHERE id = v_reply.discussion_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent discussion not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_disc.author_id != v_user_id AND NOT (v_disc.room_id IS NOT NULL AND private.is_room_admin(v_disc.room_id)) THEN
    RAISE EXCEPTION 'Only the discussion author or room admin can designate helpful answers' USING ERRCODE = '42501';
  END IF;

  IF v_reply.author_id = v_user_id THEN
    RAISE EXCEPTION 'You cannot mark your own reply as helpful' USING ERRCODE = '42501';
  END IF;

  -- Privileged update (executes as function owner postgres)
  UPDATE public.satsang_discussion_replies
  SET is_helpful = p_is_helpful, updated_at = now()
  WHERE id = p_reply_id;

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

-- Clean sync_event_participant_count: No GUCs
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

-- Clean sync_group_japa_participant_count: No GUCs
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

-- Clean protect_event_system_fields: No GUCs
CREATE OR REPLACE FUNCTION private.protect_event_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.host_id != OLD.host_id THEN
    RAISE EXCEPTION 'Cannot change event host' USING ERRCODE = '42501';
  END IF;
  IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
    RAISE EXCEPTION 'Cannot transfer event to another room' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Clean protect_group_japa_system_fields: No GUCs
CREATE OR REPLACE FUNCTION private.protect_group_japa_system_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.creator_id != OLD.creator_id THEN
    RAISE EXCEPTION 'Cannot change japa session creator' USING ERRCODE = '42501';
  END IF;
  IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
    RAISE EXCEPTION 'Cannot transfer japa session to another room' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Dedicated moderator function for pinning, locking, or changing status of discussions
CREATE OR REPLACE FUNCTION public.moderate_satsang_discussion(
  p_discussion_id UUID,
  p_is_pinned BOOLEAN DEFAULT NULL,
  p_is_locked BOOLEAN DEFAULT NULL,
  p_status TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_disc RECORD;
  v_is_admin BOOLEAN := FALSE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_disc
  FROM public.satsang_discussions
  WHERE id = p_discussion_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Discussion not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_disc.room_id IS NOT NULL AND private.is_room_admin(v_disc.room_id) THEN
    v_is_admin := TRUE;
  ELSIF v_disc.room_id IS NULL AND private.is_platform_admin() THEN
    v_is_admin := TRUE;
  END IF;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Only room administrators can moderate discussions' USING ERRCODE = '42501';
  END IF;

  IF p_status IS NOT NULL AND p_status NOT IN ('active', 'hidden', 'locked', 'archived') THEN
    RAISE EXCEPTION 'Invalid status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.satsang_discussions
  SET
    is_pinned = COALESCE(p_is_pinned, is_pinned),
    is_locked = COALESCE(p_is_locked, is_locked),
    status = COALESCE(p_status, status),
    updated_at = now()
  WHERE id = p_discussion_id;

  RETURN jsonb_build_object(
    'success', true,
    'discussion_id', p_discussion_id,
    'is_pinned', COALESCE(p_is_pinned, v_disc.is_pinned),
    'is_locked', COALESCE(p_is_locked, v_disc.is_locked),
    'status', COALESCE(p_status, v_disc.status)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.moderate_satsang_discussion(UUID, BOOLEAN, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moderate_satsang_discussion(UUID, BOOLEAN, BOOLEAN, TEXT) TO authenticated;

-- ============================================================================
-- 2. PHASE 2: MODERATOR REPORT AUTHORIZATION & AUDIT INTEGRITY
-- ============================================================================

-- Helper to check report moderation rights based on target room
CREATE OR REPLACE FUNCTION private.can_moderate_report(p_target_type TEXT, p_target_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uuid UUID;
  v_room_id UUID := NULL;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Platform admins can moderate all reports
  IF private.is_platform_admin() THEN
    RETURN TRUE;
  END IF;

  BEGIN
    v_uuid := p_target_id::uuid;
  EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
  END;

  IF p_target_type = 'discussion' THEN
    SELECT room_id INTO v_room_id FROM public.satsang_discussions WHERE id = v_uuid;
    IF v_room_id IS NOT NULL THEN
      RETURN private.is_room_admin(v_room_id);
    END IF;
  ELSIF p_target_type = 'reply' THEN
    SELECT d.room_id INTO v_room_id
    FROM public.satsang_discussion_replies r
    JOIN public.satsang_discussions d ON d.id = r.discussion_id
    WHERE r.id = v_uuid;
    IF v_room_id IS NOT NULL THEN
      RETURN private.is_room_admin(v_room_id);
    END IF;
  ELSIF p_target_type = 'resource' THEN
    SELECT room_id INTO v_room_id FROM public.satsang_resources WHERE id = v_uuid;
    IF v_room_id IS NOT NULL THEN
      RETURN private.is_room_admin(v_room_id);
    END IF;
  END IF;

  RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION private.can_moderate_report(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_moderate_report(TEXT, TEXT) TO authenticated;

-- Enforce report immutability on reporter identity, target, creation timestamp, reason/details
-- and stamp audit data on status changes
CREATE OR REPLACE FUNCTION private.protect_report_moderation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.reporter_id != OLD.reporter_id THEN
    RAISE EXCEPTION 'Cannot modify report reporter identity' USING ERRCODE = '42501';
  END IF;
  IF NEW.target_type != OLD.target_type OR NEW.target_id != OLD.target_id THEN
    RAISE EXCEPTION 'Cannot modify report target identity' USING ERRCODE = '42501';
  END IF;
  IF NEW.created_at != OLD.created_at THEN
    RAISE EXCEPTION 'Cannot modify report creation timestamp' USING ERRCODE = '42501';
  END IF;
  IF NEW.reason != OLD.reason OR NEW.details IS DISTINCT FROM OLD.details THEN
    RAISE EXCEPTION 'Cannot modify report reason or details during review' USING ERRCODE = '42501';
  END IF;

  IF NEW.status NOT IN ('pending', 'reviewed', 'dismissed', 'action_taken') THEN
    RAISE EXCEPTION 'Invalid report status' USING ERRCODE = '22023';
  END IF;

  IF NEW.status != OLD.status THEN
    NEW.reviewed_by := auth.uid();
    NEW.reviewed_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS satsang_reports_protect_moderation ON public.satsang_reports;
CREATE TRIGGER satsang_reports_protect_moderation
  BEFORE UPDATE ON public.satsang_reports
  FOR EACH ROW EXECUTE FUNCTION private.protect_report_moderation();

-- RLS: Room moderators can only view reports belonging to their rooms
DROP POLICY IF EXISTS satsang_reports_select_moderator ON public.satsang_reports;
CREATE POLICY satsang_reports_select_moderator ON public.satsang_reports
  FOR SELECT TO authenticated
  USING (
    reporter_id = (SELECT auth.uid())
    OR reviewed_by = (SELECT auth.uid())
    OR private.can_moderate_report(target_type, target_id)
  );

-- RLS: Room moderators can update reports belonging to their rooms
DROP POLICY IF EXISTS satsang_reports_update_moderator ON public.satsang_reports;
CREATE POLICY satsang_reports_update_moderator ON public.satsang_reports
  FOR UPDATE TO authenticated
  USING (
    private.can_moderate_report(target_type, target_id)
  )
  WITH CHECK (
    private.can_moderate_report(target_type, target_id)
  );

-- ============================================================================
-- 3. PHASE 3: HIDDEN DISCUSSION VISIBILITY & ACCESS CONTROL
-- ============================================================================

-- RLS: Allow author, room admins, and platform admins to inspect hidden discussions
DROP POLICY IF EXISTS satsang_discussions_select ON public.satsang_discussions;
CREATE POLICY satsang_discussions_select ON public.satsang_discussions
  FOR SELECT TO authenticated, anon
  USING (
    (
      status != 'hidden'
      OR author_id = (SELECT auth.uid())
      OR (room_id IS NOT NULL AND (SELECT private.is_room_admin(room_id)))
      OR (room_id IS NULL AND (SELECT private.is_platform_admin()))
    )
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

-- RLS: Allow author, room admins, and platform admins to inspect hidden replies
DROP POLICY IF EXISTS satsang_replies_select ON public.satsang_discussion_replies;
CREATE POLICY satsang_replies_select ON public.satsang_discussion_replies
  FOR SELECT TO authenticated, anon
  USING (
    (
      status != 'hidden'
      OR author_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.satsang_discussions d
        WHERE d.id = discussion_id
        AND (
          (d.room_id IS NOT NULL AND (SELECT private.is_room_admin(d.room_id)))
          OR (d.room_id IS NULL AND (SELECT private.is_platform_admin()))
        )
      )
    )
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

-- ============================================================================
-- 4. FOREIGN KEY INDEXES FOR SATSANG TABLES
-- ============================================================================
CREATE INDEX IF NOT EXISTS satsang_replies_parent_idx ON public.satsang_discussion_replies(parent_reply_id);
CREATE INDEX IF NOT EXISTS satsang_events_host_idx ON public.satsang_events(host_id);
CREATE INDEX IF NOT EXISTS group_japa_sessions_room_idx ON public.group_japa_sessions(room_id);
CREATE INDEX IF NOT EXISTS group_japa_sessions_creator_idx ON public.group_japa_sessions(creator_id);
CREATE INDEX IF NOT EXISTS satsang_resources_room_idx ON public.satsang_resources(room_id);
CREATE INDEX IF NOT EXISTS satsang_resources_contributor_idx ON public.satsang_resources(contributor_id);
CREATE INDEX IF NOT EXISTS satsang_reports_reporter_idx ON public.satsang_reports(reporter_id);
CREATE INDEX IF NOT EXISTS satsang_reports_reviewed_by_idx ON public.satsang_reports(reviewed_by);
