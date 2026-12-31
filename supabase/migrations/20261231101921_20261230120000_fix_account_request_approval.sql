/*
# Correction de l'approbation des demandes de compte (décembre 2026)

1. Objet
   - Remplace la fonction de validation admin `decide_account_request` par une
     version plus sûre et plus robuste.

2. Changements de comportement (approbation)
   - Le compte Auth est créé lors de l'approbation, avec un identifiant
     généré explicitement et une identité e-mail associée.
   - Une demande SANS mot de passe enregistré est refusée avec un message
     clair : la personne doit se réinscrire (sinon aucune connexion possible).
   - Si un compte existe déjà pour cette adresse e-mail, la demande est
     refusée SANS toucher au compte existant (aucune élévation de droits
     possible depuis la voie publique).

3. Sécurité
   - Garde administrateur stricte conservée : session authentifiée réelle
     (non anonyme), e-mail confirmé et rôle admin requis.
   - Exécution retirée à PUBLIC, anon, authenticated et service_role, puis
     accordée uniquement au rôle `authenticated` (la garde admin reste dans
     la fonction).

4. Notes
   - Aucune donnée utilisateur n'est modifiée ou supprimée.
   - Idempotent : la recréation de la fonction est sans effet si rejouée.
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

  SELECT id INTO v_user_id FROM auth.users
    WHERE lower(email) = v_req.email;
  IF v_user_id IS NULL THEN
    IF v_req.password_hash IS NULL THEN
      RAISE EXCEPTION 'Ancienne demande sans mot de passe : refusez-la et invitez la personne à se réinscrire.';
    END IF;
    v_user_id := pg_catalog.gen_random_uuid();
    v_password := v_req.password_hash;
    INSERT INTO auth.users
      (id, instance_id, aud, role, email, encrypted_password,
       email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
       created_at, updated_at, confirmation_token, recovery_token,
       email_change, email_change_token_new, email_change_token_current,
       phone_change, phone_change_token, reauthentication_token)
    VALUES
      (v_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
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
    RAISE EXCEPTION 'Un compte existe déjà pour cette adresse. La personne doit se connecter à son compte existant.';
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
