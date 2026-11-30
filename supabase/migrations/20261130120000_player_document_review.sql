-- Super Admin-only player document review workflow.
-- Private document bytes remain in Supabase Storage; this RPC only changes metadata.

CREATE OR REPLACE FUNCTION public.review_player_document(
  requested_document_id uuid,
  requested_status text,
  requested_message text DEFAULT NULL
)
RETURNS public.player_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  document_row public.player_documents;
  next_player_status public.player_verification_status;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_status NOT IN ('verified', 'rejected', 'requires_correction') THEN
    RAISE EXCEPTION 'invalid_player_document_status' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO document_row
  FROM public.player_documents
  WHERE id = requested_document_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'player_document_not_found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.player_documents
  SET verification_status = requested_status,
      verification_notes = NULLIF(left(btrim(coalesce(requested_message, '')), 2000), ''),
      verified_at = CASE WHEN requested_status = 'verified' THEN now() ELSE NULL END,
      verified_by = CASE WHEN requested_status = 'verified' THEN (SELECT auth.uid()) ELSE NULL END
  WHERE id = requested_document_id
  RETURNING * INTO document_row;

  next_player_status := CASE
    WHEN requested_status = 'verified' THEN 'verified'::public.player_verification_status
    WHEN requested_status = 'rejected' THEN 'rejected'::public.player_verification_status
    ELSE 'pending'::public.player_verification_status
  END;

  UPDATE public.players
  SET verification_status = next_player_status,
      verified_at = CASE WHEN requested_status = 'verified' THEN now() ELSE NULL END,
      verified_by = CASE WHEN requested_status = 'verified' THEN (SELECT auth.uid()) ELSE NULL END,
      updated_at = now()
  WHERE id = document_row.player_id;

  UPDATE public.player_category_registrations
  SET status = CASE WHEN requested_status = 'rejected' THEN 'rejected' ELSE 'pending' END,
      eligibility_reason = CASE WHEN requested_status = 'rejected' THEN 'player_document_rejected' ELSE NULL END,
      updated_at = now()
  WHERE player_id = document_row.player_id
    AND status IN ('pending', 'eligible', 'ineligible', 'approved', 'rejected');

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    'player_document_reviewed',
    'player_documents',
    requested_document_id,
    jsonb_build_object('player_id', document_row.player_id, 'status', requested_status)
  );
  RETURN document_row;
END;
$$;

REVOKE ALL ON FUNCTION public.review_player_document(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_player_document(uuid, text, text) TO authenticated;
