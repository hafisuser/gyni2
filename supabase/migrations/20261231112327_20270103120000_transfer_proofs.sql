/*
# Pièces jointes aux déclarations de virement des membres

1. Objet
   - Permet à un membre (donateur, participant ou commercial) de joindre une
     preuve à sa déclaration de virement (reçu PDF ou photo JPEG/PNG) et à
     l'administration de consulter la pièce et confirmer l'encaissement.
     L'encaissement reste manuel ; seule la consultation est automatisée.

2. Nouvelles tables
   - `donation_transfer_proofs` : pièce jointe rattachée à une déclaration
     de don (`donation_id`), avec nom de fichier, type (PDF/JPEG/PNG),
     contenu binaire (1 o à 2 Mio) et détails de paiement (1 à 500 caractères).
     La suppression d'une déclaration reste bloquée si une pièce s'y rapporte.

3. Tables modifiées
   - `donor_donations` : la contrainte sur `method` est élargie au nouveau
     mode « fast_transfer » (virement, carte, crypto, transfert rapide).
     Aucune donnée existante n'est modifiée.

4. Nouvelles fonctions
   - `submit_transfer_proof(...)`, appelée par le membre : enregistre
     atomiquement la déclaration, la clé de référence et la pièce jointe.
     Validations : montant positif à 2 décimales maximum, méthode parmi
     virement/crypto/transfert rapide, détails 1–500 caractères, nom de
     fichier sûr, contenu en base64 ≤ 2 Mio avec signature de fichier
     réelle correspondant au type déclaré (PDF/PNG/JPEG). Anti-abus :
     5 pièces par membre et par heure, 100 à l'échelle du site. Si la
     demande est rejouée à l'identique, elle retourne la déclaration
     existante sans dupliquer.
   - `get_transfer_proof(id)` : consultation de la pièce réservée à
     l'administrateur (retourne nom, contenu en base64, détails).
   - `confirm_transfer_proof(id)` : confirmation admin ; passe la
     déclaration en « confirmée », enregistre qui a confirmé, refuse les
     doubles traitements.

5. Sécurité
   - RLS activé sur la nouvelle table ; tous les accès directs retirés
     (PUBLIC, anon, authenticated, service_role) : tout passe par les trois
     fonctions. `submit_transfer_proof` exige un membre authentifié confirmé
     des trois espaces ; lecture et confirmation avec garde admin stricte.

6. Notes
   - Aucune donnée utilisateur existante n'est modifiée ou supprimée.
   - Idempotent : la contrainte est recréée seulement si absente.
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conname='donor_donations_method_check' AND conrelid='public.donor_donations'::regclass
  ) THEN
    ALTER TABLE public.donor_donations ADD CONSTRAINT donor_donations_method_check
      CHECK (method IN ('virement','card','crypto','fast_transfer'));
  ELSIF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint c
    WHERE c.conname='donor_donations_method_check' AND c.conrelid='public.donor_donations'::regclass
      AND pg_get_constraintdef(c.oid) LIKE '%fast_transfer%'
  ) THEN
    ALTER TABLE public.donor_donations DROP CONSTRAINT donor_donations_method_check;
    ALTER TABLE public.donor_donations ADD CONSTRAINT donor_donations_method_check
      CHECK (method IN ('virement','card','crypto','fast_transfer'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.donation_transfer_proofs (
  donation_id uuid PRIMARY KEY REFERENCES public.donor_donations(id) ON DELETE RESTRICT,
  filename text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('application/pdf','image/jpeg','image/png')),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 2097152),
  payment_details text NOT NULL CHECK (length(btrim(payment_details)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.donation_transfer_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.donation_transfer_proofs FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_transfer_proof(p_id uuid,p_campaign_id bigint,p_amount numeric,p_method text,p_payment_details text,p_filename text,p_media_type text,p_content text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email text; v_campaign text; v_data bytea; v_existing public.donor_donations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    OR coalesce(auth.jwt()->'app_metadata'->>'space','') NOT IN ('donateur','participant','commercial') THEN RAISE EXCEPTION 'member_required'; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false);
  IF v_email IS NULL THEN RAISE EXCEPTION 'email_confirmation_required'; END IF;
  IF p_id IS NULL OR p_campaign_id IS NULL OR p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000000 OR p_amount <> trunc(p_amount,2)
    OR coalesce(p_method,'') NOT IN ('virement','crypto','fast_transfer')
    OR p_payment_details IS NULL OR length(btrim(p_payment_details)) NOT BETWEEN 1 AND 500
    OR p_filename IS NULL OR length(p_filename) NOT BETWEEN 1 AND 180 OR p_filename ~ E'[/\\\\[:cntrl:]]'
    OR p_content IS NULL OR length(p_content) > 2796204 OR p_content !~ '^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$'
    OR coalesce(p_media_type,'') NOT IN ('application/pdf','image/jpeg','image/png') THEN RAISE EXCEPTION 'invalid_request'; END IF;
  BEGIN v_data := pg_catalog.decode(p_content,'base64'); EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'invalid_file'; END;
  IF octet_length(v_data) NOT BETWEEN 1 AND 2097152 OR NOT (
    (p_media_type='application/pdf' AND lower(p_filename) ~ '\.pdf$' AND substring(v_data FROM 1 FOR 5)=pg_catalog.decode('255044462d','hex')) OR
    (p_media_type='image/png' AND lower(p_filename) ~ '\.png$' AND substring(v_data FROM 1 FOR 8)=pg_catalog.decode('89504e470d0a1a0a','hex')) OR
    (p_media_type='image/jpeg' AND lower(p_filename) ~ '\.jpe?g$' AND substring(v_data FROM 1 FOR 3)=pg_catalog.decode('ffd8ff','hex'))
  ) THEN RAISE EXCEPTION 'invalid_file'; END IF;
  SELECT content->'name'->>'fr' INTO v_campaign FROM public.cms_campaigns WHERE id=p_campaign_id;
  IF v_campaign IS NULL THEN RAISE EXCEPTION 'campaign_not_found'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(537129864);
  SELECT * INTO v_existing FROM public.donor_donations WHERE id=p_id;
  IF FOUND THEN
    IF v_existing.user_id IS DISTINCT FROM auth.uid() OR v_existing.provider_reference IS DISTINCT FROM 'proof:'||p_id::text
      OR v_existing.campaign_id IS DISTINCT FROM p_campaign_id OR v_existing.amount IS DISTINCT FROM p_amount OR v_existing.method IS DISTINCT FROM p_method
      OR NOT EXISTS (SELECT 1 FROM public.donation_transfer_proofs f WHERE f.donation_id=p_id AND f.filename=p_filename AND f.media_type=p_media_type AND f.content=v_data AND f.payment_details=p_payment_details)
    THEN RAISE EXCEPTION 'id_conflict'; END IF;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM public.donor_donations WHERE provider_reference LIKE 'proof:%' AND created_at > now()-interval '1 hour') >= 100
    OR (SELECT count(*) FROM public.donor_donations WHERE user_id=auth.uid() AND provider_reference LIKE 'proof:%' AND created_at > now()-interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'rate_limited';
  END IF;
  INSERT INTO public.donor_donations(id,user_id,email,campaign_id,campaign_name,amount,frequency,method,status,provider_reference)
  VALUES(p_id,auth.uid(),v_email,p_campaign_id,v_campaign,p_amount,'oneTime',p_method,'pending','proof:'||p_id::text);
  INSERT INTO public.donation_transfer_proofs(donation_id,filename,media_type,content,payment_details)
  VALUES(p_id,p_filename,p_media_type,v_data,p_payment_details);
  RETURN p_id;
END;
$$;
CREATE OR REPLACE FUNCTION public.get_transfer_proof(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin()
    OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false) AND raw_app_meta_data->>'role'='admin') THEN RAISE EXCEPTION 'admin_required'; END IF;
  SELECT jsonb_build_object('name',f.filename,'content',pg_catalog.encode(f.content,'base64'),'details',f.payment_details) INTO result
  FROM public.donation_transfer_proofs f WHERE f.donation_id=p_id;
  IF result IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  RETURN result;
END;
$$;
CREATE OR REPLACE FUNCTION public.confirm_transfer_proof(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin()
    OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false) AND raw_app_meta_data->>'role'='admin') THEN RAISE EXCEPTION 'admin_required'; END IF;
  UPDATE public.donor_donations SET status='confirmed',updated_at=now()
    WHERE id=p_id AND status='pending' AND provider_reference='proof:'||id::text
      AND EXISTS(SELECT 1 FROM public.donation_transfer_proofs f WHERE f.donation_id=p_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found_or_processed'; END IF;
  INSERT INTO public.donor_transfer_confirmations(donation_id,confirmed_by) VALUES(p_id,auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.submit_transfer_proof(uuid,bigint,numeric,text,text,text,text,text),public.get_transfer_proof(uuid),public.confirm_transfer_proof(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.submit_transfer_proof(uuid,bigint,numeric,text,text,text,text,text),public.get_transfer_proof(uuid),public.confirm_transfer_proof(uuid) TO authenticated;
