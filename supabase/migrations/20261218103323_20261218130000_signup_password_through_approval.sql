/*
# Signup password carried through approval

1. What changes
   - `account_requests`: new nullable column `password_hash` (bcrypt).
   - `submit_account_request`: new optional `p_password` argument. When the
     public form collected a password, it is validated (6-72 characters) and
     stored as a bcrypt hash — never plaintext, never returned.
   - `decide_account_request`: when approving, a freshly created Auth account
     now uses the applicant's chosen password hash. If no password was
     collected (donation flows), a random server-generated password is still
     used as before. Pre-existing accounts keep their own password.

2. Why
   Previously every approved signup received a random password the applicant
   never knew, so first login always failed. The chosen password now survives
   the admin-approval round-trip.

3. Security
   - Hash computed server-side with pgcrypto bcrypt; the plaintext password
     never lands in a table and is never returned to any client.
   - Old 6-arg function version dropped; EXECUTE re-granted identically
     (submit to anon+authenticated, decide to authenticated only).
*/

ALTER TABLE public.account_requests ADD COLUMN IF NOT EXISTS password_hash text;

DROP FUNCTION IF EXISTS public.submit_account_request(text,text,text,text,text,uuid);

CREATE OR REPLACE FUNCTION public.submit_account_request(
  p_full_name text,
  p_email text,
  p_requested_space text,
  p_applicant_profile text,
  p_consent_version text,
  p_idempotency_key uuid,
  p_password text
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
  -- Mot de passe facultatif (les parcours don peuvent ne pas en collecter) ;
  -- s'il est fourni : 6 à 72 caractères (limite bcrypt), haché immédiatement.
  IF p_password IS NOT NULL AND (length(p_password) < 6 OR length(p_password) > 72) THEN
    RAISE EXCEPTION 'Mot de passe invalide';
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
     consent_version, consented_at, idempotency_key, password_hash)
  VALUES
    (v_name, v_email, p_requested_space, p_applicant_profile,
     btrim(p_consent_version), clock_timestamp(), p_idempotency_key,
     CASE WHEN p_password IS NULL THEN NULL
          ELSE extensions.crypt(p_password, extensions.gen_salt('bf', 10)) END)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_account_request(text,text,text,text,text,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_account_request(text,text,text,text,text,uuid,text)
  TO anon, authenticated;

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
    -- Mot de passe choisi par le demandeur s'il a été collecté (haché) ;
    -- sinon mot de passe aléatoire fort, réinitialisation ultérieure.
    v_password := coalesce(
      v_req.password_hash,
      extensions.crypt(extensions.encode(gen_random_bytes(24), 'hex'),
                       extensions.gen_salt('bf', 10)));
    INSERT INTO auth.users
      (instance_id, aud, role, email, encrypted_password,
       email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
       created_at, updated_at, confirmation_token, recovery_token,
       email_change, email_change_token_new, email_change_token_current,
       phone_change, phone_change_token, reauthentication_token)
    VALUES
      ('00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       v_req.email, v_password,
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
