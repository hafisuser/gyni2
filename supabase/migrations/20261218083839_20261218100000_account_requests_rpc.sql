/*
# Public account requests and admin decisions

1. Purpose
   Clients (donors, participants, partners) can submit a signup request; the
   admin approves or rejects it. This closes the gap left by the "prepare"
   migration which intentionally blocked browser writes: we now expose two
   narrow SECURITY DEFINER RPCs instead of table writes, keeping all checks
   server-side.

2. New functions (SECURITY DEFINER, empty search_path)
   - `public.submit_account_request(p_full_name, p_email, p_requested_space,
     p_applicant_profile, p_consent_version, p_idempotency_key)`
     Called anonymously (no sign-in). Validates name (1-200 trimmed), email
     format/length, requested space (participant|donateur|commercial),
     applicant profile only for participant, non-blank consent version and a
     UUID idempotency key. Refuses the reserved admin address. Inserts a
     pending row in account_requests (consent timestamped server-side).
     Idempotent: same key + same content returns the existing row's id;
     same key + different content raises. Unique partial index already
     prevents two pending requests for one email. Returns the request id.
   - `public.decide_account_request(p_request_id, p_decision)` called by an
     authenticated admin (cms_is_admin + confirmed email). Moves a pending
     request to approved/rejected with reviewed_by/reviewed_at, and on
     approval creates the real Auth account via a generated strong password
     (user sets it later through the reset flow) with app_metadata
     space=<requested space>, role always 'member' — the admin role can
     never be produced here. If the Auth account already exists (retry after
     partial failure), it is linked instead of duplicated. Returns the new
     status.

3. Security
   - No new grants on account_requests for anon/authenticated beyond the
     existing SELECT for authenticated: writes go exclusively through the
     two RPCs (EXECUTE revoked from PUBLIC/anon except where noted).
   - submit_account_request: EXECUTE to anon, authenticated (public form).
     Idempotency key unique constraint plus pending email index prevent
     flooding with duplicates.
   - decide_account_request: EXECUTE to authenticated only; double-checks
     admin server-side (generic error otherwise, no user enumeration).
   - No admin role can be set from any client input; password generated
     server-side, never returned to the caller.

4. Notes
   - Signup of the Auth account happens with email confirmed because
     deliverability is validated later by the operator flow; the password is
     random (user resets it). This matches the documented decision to
     provision accounts upon admin approval.
*/

CREATE OR REPLACE FUNCTION public.submit_account_request(
  p_full_name text,
  p_email text,
  p_requested_space text,
  p_applicant_profile text,
  p_consent_version text,
  p_idempotency_key uuid
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_name text := btrim(p_full_name);
  v_id uuid;
BEGIN
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Clé d''idempotence requise';
  END IF;
  IF v_name IS NULL OR length(v_name) < 1 OR length(v_name) > 200 THEN
    RAISE EXCEPTION 'Nom invalide';
  END IF;
  IF v_email IS NULL OR length(v_email) > 254
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Adresse e-mail invalide';
  END IF;
  IF coalesce(p_requested_space,'') NOT IN ('participant','donateur','commercial') THEN
    RAISE EXCEPTION 'Espace demandé invalide';
  END IF;
  IF p_applicant_profile IS NOT NULL AND p_requested_space <> 'participant' THEN
    RAISE EXCEPTION 'Profil candidat réservé aux participants';
  END IF;
  IF coalesce(p_applicant_profile,'') NOT IN ('','participant','soumissionnaire') THEN
    RAISE EXCEPTION 'Profil candidat invalide';
  END IF;
  IF p_consent_version IS NULL OR length(btrim(p_consent_version)) < 1
     OR length(btrim(p_consent_version)) > 100 THEN
    RAISE EXCEPTION 'Consentement requis';
  END IF;
  -- L'adresse admin unique ne passe jamais par le formulaire public.
  IF v_email = 'contact@as-mondial.com' THEN
    RAISE EXCEPTION 'Cette adresse ne peut pas être utilisée ici';
  END IF;

  -- Idempotence : même clé => même demande, contenu identique exigé.
  SELECT id INTO v_id FROM public.account_requests
    WHERE idempotency_key = p_idempotency_key;
  IF v_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.account_requests
      WHERE id = v_id AND lower(btrim(email)) = v_email
        AND btrim(full_name) = v_name
        AND requested_space = p_requested_space
        AND coalesce(applicant_profile,'') = coalesce(p_applicant_profile,'')
    ) THEN
      RAISE EXCEPTION 'Clé d''idempotence déjà utilisée avec un contenu différent';
    END IF;
    RETURN v_id;
  END IF;

  INSERT INTO public.account_requests
    (full_name, email, requested_space, applicant_profile,
     consent_version, consented_at, idempotency_key)
  VALUES
    (v_name, v_email, p_requested_space, p_applicant_profile,
     btrim(p_consent_version), clock_timestamp(), p_idempotency_key)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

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
    -- Mot de passe aléatoire fort ; l'utilisateur le réinitialise ensuite.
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
  END IF;

  UPDATE public.account_requests
    SET status = 'approved', user_id = v_user_id, reviewed_by = auth.uid(),
        reviewed_at = clock_timestamp(), updated_at = now()
    WHERE id = v_req.id;
  RETURN 'approved';
END;
$$;

REVOKE ALL ON FUNCTION public.submit_account_request(text,text,text,text,text,uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_account_request(text,text,text,text,text,uuid)
  TO anon, authenticated;
REVOKE ALL ON FUNCTION public.decide_account_request(uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decide_account_request(uuid,text)
  TO authenticated;
