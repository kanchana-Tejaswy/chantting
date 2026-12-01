-- Migration 0020: Allow authenticated users to delete their own chanting session records.
-- Foreign keys on chanting_records(session_id) and manual_name_entries(session_id)
-- specify ON DELETE SET NULL, ensuring all chanted rounds and holy names remain strictly preserved.

GRANT DELETE ON public.chanting_sessions TO authenticated;

DROP POLICY IF EXISTS chanting_sessions_delete_own ON public.chanting_sessions;
CREATE POLICY chanting_sessions_delete_own ON public.chanting_sessions
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
