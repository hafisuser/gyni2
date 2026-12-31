/*
# Fix decide_account_request: pgcrypto functions are not on the search path

1. What changes
   - `decide_account_request` referenced `gen_random_bytes` and `extensions.encode`
     with an empty search_path. On this project `gen_random_bytes` lives in the
     `extensions` schema (pgcrypto), so approval raised "function does not exist"
     after the auth.users row was inserted. Replaced with `extensions.gen_random_bytes`
     and `extensions.encode`/`extensions.crypt`/`extensions.gen_salt` for consistency.
2. Security
   - No behavior or grant change: still SECURITY DEFINER, search_path locked,
     admin-only (cms_is_admin + confirmed non-anonymous session).
*/

CREATE OR REPLACE FUNCTION public.decide_account_request(
  p_request_id uuid,
  p_decision text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_req public.account_requests%ROWTYPE;
  v_user_id uuid;
  v_password text;
BEGIN
  IF auth.uid() IS NULL
     OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     OR NOT public.cms_is_admin()
     OR NOT EXISTS (
       SELECT 1 FROM auth.users
       WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL
         AND NOT coalesce(is_anonymous, false)
     ) THEN
    RAISE EXCEPTION 'Administrateur authentifié requis';
  END IF;
  IF coalesce(p_decision,'') NOT IN ('approved','rejected') THEN
    RAISE EXCEPTION 'Décision invalide';
  END IF;

  SELECT * INTO v_req FROM public.account_requests
    WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Demande introuvable';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Cette demande a déjà été traitée';
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.account_requests
      SET status = 'rejected', reviewed_by = auth.uid(),
          reviewed_at = clock_timestamp(), updated_at = now()
      WHERE id = v_req.id;
    RETURN 'rejected';
  END IF;

  -- Approbation : créer le compte Auth s'il n'existe pas déjà (reprise).
  SELECT id INTO v_user_id FROM auth.users
    WHERE lower(email) = v_req.email;
  IF v_user_id IS NULL THEN
    v_password := extensions.encode(extensions.gen_random_bytes(24), 'hex');
    INSERT INTO auth.users
      (instance_id, aud, role, email, encrypted_password,
       email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
       created_at, updated_at, confirmation_token, recovery_token,
       email_change, email_change_token_new, email_change_token_current,
       phone_change, phone_change_token, reauthentication_token)
    VALUES
      ('00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       v_req.email, extensions.crypt(v_password, extensions.gen_salt('bf', 10)),
       clock_timestamp(),
       jsonb_build_object('role','member','space', v_req.requested_space),
       jsonb_build_object('name', v_req.full_name),
       clock_timestamp(), clock_timestamp(), '', '', '', '', '', '', '', '')
    RETURNING id INTO v_user_id;
    INSERT INTO auth.identities
      (id, user_id, provider_id, provider, identity_data,
       last_sign_in_at, created_at, updated_at)
    VALUES
      (gen_random_uuid(), v_user_id, v_user_id::text, 'email',
       jsonb_build_object('sub', v_user_id::text, 'email', v_req.email,
                          'email_verified', true, 'phone_verified', false),
       clock_timestamp(), clock_timestamp(), clock_timestamp());
  ELSE
    -- Compte déjà inscrit en direct pendant l'attente : lui attribuer
    -- l'espace demandé (le rôle reste 'member', jamais admin).
    UPDATE auth.users
      SET raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb)
            || jsonb_build_object('role','member','space', v_req.requested_space),
          updated_at = now()
      WHERE id = v_user_id;
  END IF;

  UPDATE public.account_requests
    SET status = 'approved', user_id = v_user_id, reviewed_by = auth.uid(),
        reviewed_at = clock_timestamp(), updated_at = now()
    WHERE id = v_req.id;
  RETURN 'approved';
END;
$$;

REVOKE ALL ON FUNCTION public.decide_account_request(uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decide_account_request(uuid,text)
  TO authenticated;
