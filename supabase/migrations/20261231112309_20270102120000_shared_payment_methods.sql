/*
# Moyens de paiement publiés (coordonnées de réception)

1. Objet
   - Permet à l'administration de publier les coordonnées de réception des
     dons : virement bancaire, porte-monnaie crypto, services de transfert.
     Aucune clé privée ni secret de passerelle : uniquement des coordonnées
     publiques affichées aux donateurs.

2. Nouvelles tables
   - `asm_payment_settings` : ligne unique (singleton) stockant la
     configuration en JSON (`config`), un numéro de version (`revision`)
     pour éviter les écrasements concurrents, la date de mise à jour et
     l'administrateur qui l'a faite (`updated_by`).

3. Nouvelles fonctions
   - `asm_valid_payment_text` / `asm_valid_iban` : utilitaires internes de
     validation (textes de longueurs bornées, algorithme de contrôle de
     l'IBAN).
   - `get_payment_settings()` : lecture publique. Le public ne voit que les
     moyens activés ; l'administrateur authentifié et confirmé voit tout
     (y compris les brouillons désactivés).
   - `save_payment_settings(config, revision_attendue)` : écriture réservée
     à l'administrateur. Validation stricte de la structure (banque : nom,
     titulaire, IBAN, BIC, instructions ; crypto : identifiant, nom,
     symbole, réseau, adresse ; transferts : identifiant, opérateur,
     destinataire, instructions), limites de taille, identifiants uniques,
     et contrôle de version pour refuser deux modifications simultanées.

4. Sécurité
   - RLS activé sur la nouvelle table ; tous les accès directs retirés
     (PUBLIC, anon, authenticated, service_role) : les échanges passent
     uniquement par les deux fonctions ci-dessus.
   - `get_payment_settings` exécutable par anon + authenticated (lecture
     filtrée) ; `save_payment_settings` uniquement par authenticated, avec
     la garde admin stricte dans la fonction.

5. Notes
   - Aucune donnée utilisateur n'est modifiée ; une ligne de configuration
     vide (tout désactivé) est créée si elle n'existe pas encore.
   - Idempotent : rejouable sans erreur.
*/

CREATE TABLE IF NOT EXISTS public.asm_payment_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision bigint NOT NULL DEFAULT 0,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.asm_payment_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asm_payment_settings FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO public.asm_payment_settings(singleton,config)
SELECT true,'{"bank":{"enabled":false,"bankName":"","accountHolder":"","iban":"","bic":"","instructions":""},"cryptos":[],"transfers":[]}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM public.asm_payment_settings WHERE singleton=true);

CREATE OR REPLACE FUNCTION public.asm_valid_payment_text(value jsonb, max_length integer, required boolean DEFAULT false)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_typeof(value)='string' AND length(value #>> '{}') <= max_length
    AND (NOT required OR length(btrim(value #>> '{}')) > 0), false)
$$;
CREATE OR REPLACE FUNCTION public.asm_valid_iban(value text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE iban text := upper(regexp_replace(coalesce(value,''),'[[:space:]]','','g'));
  rearranged text; ch text; digits text; i integer; j integer; remainder integer := 0;
BEGIN
  IF length(iban) NOT BETWEEN 15 AND 34 OR iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]+$' THEN RETURN false; END IF;
  rearranged := substring(iban FROM 5) || substring(iban FROM 1 FOR 4);
  FOR i IN 1..length(rearranged) LOOP
    ch := substring(rearranged FROM i FOR 1);
    digits := CASE WHEN ch BETWEEN 'A' AND 'Z' THEN (ascii(ch)-55)::text ELSE ch END;
    FOR j IN 1..length(digits) LOOP remainder := (remainder*10 + substring(digits FROM j FOR 1)::integer) % 97; END LOOP;
  END LOOP;
  RETURN remainder=1;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_payment_settings() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.asm_payment_settings%ROWTYPE; result jsonb;
BEGIN
  SELECT * INTO STRICT s FROM public.asm_payment_settings WHERE singleton=true;
  IF auth.uid() IS NOT NULL AND public.cms_is_admin() AND EXISTS (SELECT 1 FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false) AND raw_app_meta_data->>'role'='admin') THEN
    RETURN jsonb_build_object('revision',s.revision,'config',s.config);
  END IF;
  result := jsonb_build_object(
    'bank', CASE WHEN s.config->'bank'->'enabled' = 'true'::jsonb THEN s.config->'bank' ELSE jsonb_build_object('enabled',false,'bankName','','accountHolder','','iban','','bic','','instructions','') END,
    'cryptos',coalesce((SELECT jsonb_agg(x ORDER BY n) FROM jsonb_array_elements(s.config->'cryptos') WITH ORDINALITY t(x,n) WHERE x->'enabled'='true'::jsonb),'[]'::jsonb),
    'transfers',coalesce((SELECT jsonb_agg(x ORDER BY n) FROM jsonb_array_elements(s.config->'transfers') WITH ORDINALITY t(x,n) WHERE x->'enabled'='true'::jsonb),'[]'::jsonb));
  RETURN jsonb_build_object('revision',s.revision,'config',result);
END;
$$;

CREATE OR REPLACE FUNCTION public.save_payment_settings(p_config jsonb, p_expected_revision bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE b jsonb; item jsonb; enabled boolean; v_revision bigint; ids text[] := ARRAY[]::text[]; v_id text;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin()
    OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous,false) AND raw_app_meta_data->>'role'='admin') THEN
    RAISE EXCEPTION 'admin_required';
  END IF;
  IF p_expected_revision IS NULL OR jsonb_typeof(p_config) IS DISTINCT FROM 'object'
    OR (SELECT count(*) FROM jsonb_object_keys(p_config)) <> 3
    OR jsonb_typeof(p_config->'bank') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_config->'cryptos') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_config->'transfers') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_config'; END IF;
  IF jsonb_array_length(p_config->'cryptos') > 20 OR jsonb_array_length(p_config->'transfers') > 20 OR pg_column_size(p_config)>30000 THEN RAISE EXCEPTION 'invalid_config'; END IF;
  b:=p_config->'bank';
  IF (SELECT count(*) FROM jsonb_object_keys(b)) <> 6 OR jsonb_typeof(b->'enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_bank'; END IF;
  enabled := (b->>'enabled')::boolean;
  IF NOT public.asm_valid_payment_text(b->'bankName',120,enabled) OR NOT public.asm_valid_payment_text(b->'accountHolder',160,enabled)
    OR NOT public.asm_valid_payment_text(b->'iban',42,enabled) OR NOT public.asm_valid_payment_text(b->'bic',11,false)
    OR NOT public.asm_valid_payment_text(b->'instructions',2000,false) THEN RAISE EXCEPTION 'invalid_bank'; END IF;
  IF enabled AND (NOT public.asm_valid_iban(b->>'iban') OR (btrim(b->>'bic') <> '' AND upper(btrim(b->>'bic')) !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$')) THEN RAISE EXCEPTION 'invalid_bank'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_config->'cryptos') LOOP
    IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 6 OR jsonb_typeof(item->'enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_crypto'; END IF;
    enabled := (item->>'enabled')::boolean;
    IF NOT public.asm_valid_payment_text(item->'id',80,true) OR NOT public.asm_valid_payment_text(item->'name',100,enabled)
      OR NOT public.asm_valid_payment_text(item->'symbol',20,enabled) OR NOT public.asm_valid_payment_text(item->'network',100,enabled)
      OR NOT public.asm_valid_payment_text(item->'address',250,enabled) THEN RAISE EXCEPTION 'invalid_crypto'; END IF;
    v_id:=item->>'id'; IF v_id=ANY(ids) THEN RAISE EXCEPTION 'duplicate_id'; END IF; ids:=array_append(ids,v_id);
  END LOOP;
  FOR item IN SELECT value FROM jsonb_array_elements(p_config->'transfers') LOOP
    IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 5 OR jsonb_typeof(item->'enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_transfer'; END IF;
    enabled := (item->>'enabled')::boolean;
    IF NOT public.asm_valid_payment_text(item->'id',80,true) OR NOT public.asm_valid_payment_text(item->'provider',100,enabled)
      OR NOT public.asm_valid_payment_text(item->'recipient',200,enabled) OR NOT public.asm_valid_payment_text(item->'instructions',2000,enabled) THEN RAISE EXCEPTION 'invalid_transfer'; END IF;
    v_id:=item->>'id'; IF v_id=ANY(ids) THEN RAISE EXCEPTION 'duplicate_id'; END IF; ids:=array_append(ids,v_id);
  END LOOP;
  UPDATE public.asm_payment_settings SET config=p_config,revision=revision+1,updated_by=auth.uid(),updated_at=now()
    WHERE singleton=true AND revision=p_expected_revision RETURNING revision INTO v_revision;
  IF NOT FOUND THEN RAISE EXCEPTION 'revision_conflict'; END IF;
  RETURN v_revision;
END;
$$;
REVOKE ALL ON FUNCTION public.asm_valid_payment_text(jsonb,integer,boolean), public.asm_valid_iban(text), public.get_payment_settings(), public.save_payment_settings(jsonb,bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_payment_settings() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_payment_settings(jsonb,bigint) TO authenticated;
