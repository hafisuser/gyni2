/*
# Account decision: assign space to pre-existing accounts

1. What changes
   - `decide_account_request`: when approving a request whose e-mail already
     has an Auth account (created by a direct signup while the request was
     pending), the approval now updates that account's app_metadata to the
     requested space (role stays 'member' — never admin). Previously only
     freshly created accounts received the space, leaving pre-existing ones
     as participants.

2. Security
   - Same admin-only guard as before; no client input reaches app_metadata
     except the requested_space validated at submission time
     (participant|donateur|commercial).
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
    v_password := extensions.encode(gen_random_bytes(24), 'hex');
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
