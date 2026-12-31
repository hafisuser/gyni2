-- Préparation du parcours vérifié : activer le hook Auth et la confirmation e-mail
-- AVANT de déployer le frontend correspondant (voir docs/inscriptions-verifiees.md).
BEGIN;

-- Fermer définitivement l'ancienne voie publique et sa confirmation fictive.
REVOKE EXECUTE ON FUNCTION public.submit_account_request(text,text,text,text,text,uuid,text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.asm_signup_intake() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_source text; v_space text; v_name text;
BEGIN
  v_source := NEW.raw_user_meta_data->>'asm_signup_source';
  IF v_source IS NULL THEN RETURN NEW; END IF;
  IF v_source NOT IN ('direct','donation','project') THEN RAISE EXCEPTION 'Parcours invalide'; END IF;
  v_name := btrim(coalesce(NEW.raw_user_meta_data->>'name',''));
  v_space := CASE v_source WHEN 'donation' THEN 'donateur' WHEN 'project' THEN 'participant' ELSE NEW.raw_user_meta_data->>'asm_signup_space' END;
  IF length(v_name) NOT BETWEEN 1 AND 200 OR v_space IS NULL OR v_space NOT IN ('participant','donateur','commercial') THEN
    RAISE EXCEPTION 'Données d’inscription invalides';
  END IF;
  IF v_source = 'direct' THEN
    INSERT INTO public.account_requests(user_id,full_name,email,requested_space,consent_version,consented_at,idempotency_key)
    VALUES (NEW.id,v_name,lower(btrim(NEW.email)),v_space,'asm-compte-v1',clock_timestamp(),pg_catalog.gen_random_uuid());
  ELSE
    UPDATE auth.users SET raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb) || jsonb_build_object('role','member','space',v_space)
    WHERE id=NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.asm_signup_intake() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER asm_signup_intake AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.asm_signup_intake();

-- Cette fonction ne suffit pas tant qu'elle n'est pas activée comme Custom Access Token Hook.
CREATE FUNCTION public.asm_access_token_hook(event jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_uid uuid; v_pending boolean; v_confirmed boolean;
BEGIN
  v_uid := (event->>'user_id')::uuid;
  SELECT EXISTS(SELECT 1 FROM public.account_requests r WHERE r.user_id=v_uid AND r.status IN ('pending','rejected')) INTO v_pending;
  SELECT u.email_confirmed_at IS NOT NULL INTO v_confirmed FROM auth.users u WHERE u.id=v_uid;
  IF v_pending OR NOT coalesce(v_confirmed,false) THEN
    RETURN jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Adresse non confirmée ou compte en attente de validation.'));
  END IF;
  RETURN jsonb_build_object('claims',event->'claims');
END;
$$;
REVOKE ALL ON FUNCTION public.asm_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.asm_access_token_hook(jsonb) TO supabase_auth_admin;

CREATE OR REPLACE FUNCTION public.decide_account_request(p_request_id uuid,p_decision text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_req public.account_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin()
    OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false)) THEN
    RAISE EXCEPTION 'Administrateur authentifié requis';
  END IF;
  IF coalesce(p_decision,'') NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Décision invalide'; END IF;
  SELECT * INTO v_req FROM public.account_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.status <> 'pending' THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
  IF p_decision = 'approved' THEN
    IF v_req.user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v_req.user_id AND lower(u.email)=lower(v_req.email) AND u.email_confirmed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Adresse non confirmée ou ancienne demande : la personne doit confirmer son e-mail ou se réinscrire.';
    END IF;
    UPDATE auth.users SET raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb) || jsonb_build_object('role','member','space',v_req.requested_space),updated_at=now()
    WHERE id=v_req.user_id AND coalesce(raw_app_meta_data->>'role','') <> 'admin';
    IF NOT FOUND THEN RAISE EXCEPTION 'Compte réservé ou introuvable'; END IF;
  END IF;
  UPDATE public.account_requests SET status=p_decision,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),updated_at=now(),password_hash=NULL WHERE id=v_req.id;
  RETURN p_decision;
END;
$$;
REVOKE ALL ON FUNCTION public.decide_account_request(uuid,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decide_account_request(uuid,text) TO authenticated;
COMMIT;
