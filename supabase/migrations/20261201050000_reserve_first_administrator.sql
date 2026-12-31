-- Initialisation unique réservée à l’adresse validée par le propriétaire.
-- À appliquer AVANT la première inscription / invitation Supabase Auth.
-- Si Auth contient déjà un utilisateur, aucune promotion automatique n’est armée.
BEGIN;

-- Empêche une inscription de se glisser entre le contrôle de vacuité et
-- l’installation des triggers. L’opération exige le rôle de migration privilégié.
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;

CREATE SCHEMA IF NOT EXISTS asm_private;
REVOKE ALL ON SCHEMA asm_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE asm_private.first_admin_bootstrap (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  reserved_email text NOT NULL CHECK (reserved_email='contact@amour-solidarite.org'),
  state text NOT NULL CHECK (state IN ('armed','pending_confirmation','completed','blocked_existing_users')),
  -- Pas de FK/cascade : supprimer le compte ne doit jamais réarmer la règle.
  reserved_user_id uuid,
  reserved_at timestamptz,
  completed_at timestamptz,
  installed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (state IN ('armed','blocked_existing_users') AND reserved_user_id IS NULL AND reserved_at IS NULL AND completed_at IS NULL)
    OR (state='pending_confirmation' AND reserved_user_id IS NOT NULL AND reserved_at IS NOT NULL AND completed_at IS NULL)
    OR (state='completed' AND reserved_user_id IS NOT NULL AND reserved_at IS NOT NULL AND completed_at IS NOT NULL)
  )
);
ALTER TABLE asm_private.first_admin_bootstrap ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON asm_private.first_admin_bootstrap FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO asm_private.first_admin_bootstrap(singleton,reserved_email,state)
SELECT true,'contact@amour-solidarite.org',
  CASE WHEN EXISTS (SELECT 1 FROM auth.users) THEN 'blocked_existing_users' ELSE 'armed' END;

CREATE FUNCTION asm_private.reserve_first_administrator()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE setup asm_private.first_admin_bootstrap%ROWTYPE;
BEGIN
  -- Singleton verrouillé dans la transaction Auth : une seule réservation
  -- peut gagner, et une inscription annulée annule aussi sa réservation.
  SELECT * INTO STRICT setup FROM asm_private.first_admin_bootstrap
    WHERE singleton=true FOR UPDATE;

  IF setup.state IN ('completed','blocked_existing_users') THEN
    RETURN NEW;
  END IF;

  IF TG_OP='INSERT' THEN
    IF setup.state<>'armed'
       OR lower(btrim(coalesce(NEW.email,'')))<>setup.reserved_email THEN
      RAISE EXCEPTION 'Initialisation de l’administration réservée. Contactez le responsable du site.';
    END IF;
    -- Les inscriptions anonymes/au téléphone sans cette adresse ne réservent rien.
    IF coalesce(NEW.is_anonymous,false) THEN
      RAISE EXCEPTION 'Une identité e-mail vérifiée est requise pour initialiser l’administration.';
    END IF;
    IF NEW.email_confirmed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Créez le premier compte sans confirmation automatique et confirmez son adresse par e-mail.';
    END IF;
    UPDATE asm_private.first_admin_bootstrap
      SET state='pending_confirmation',reserved_user_id=NEW.id,reserved_at=clock_timestamp()
      WHERE singleton=true;
    -- Aucun privilège admin avant confirmation. Ne jamais lire raw_user_meta_data.
    NEW.raw_app_meta_data:=coalesce(NEW.raw_app_meta_data,'{}'::jsonb)
      || '{"role":"member","space":"participant"}'::jsonb;
  ELSE
    IF setup.state<>'pending_confirmation' OR NEW.id<>setup.reserved_user_id THEN
      RETURN NEW;
    END IF;
    IF lower(btrim(coalesce(NEW.email,'')))<>setup.reserved_email THEN
      RAISE EXCEPTION 'L’adresse réservée ne peut pas changer pendant l’initialisation.';
    END IF;
  END IF;

  -- Supabase Auth est seul habilité à confirmer l’e-mail ; les clients ne
  -- peuvent pas écrire auth.users.email_confirmed_at. Les opérateurs Auth
  -- demeurent de confiance et ne doivent pas cocher une confirmation fictive.
  IF TG_OP='UPDATE' AND NEW.email_confirmed_at IS NOT NULL THEN
    NEW.raw_app_meta_data:=coalesce(NEW.raw_app_meta_data,'{}'::jsonb)
      || '{"role":"admin","space":"participant"}'::jsonb;
    UPDATE asm_private.first_admin_bootstrap
      SET state='completed',completed_at=clock_timestamp()
      WHERE singleton=true;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION asm_private.reserve_first_administrator() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER asm_reserve_first_admin_insert
  BEFORE INSERT ON auth.users FOR EACH ROW
  EXECUTE FUNCTION asm_private.reserve_first_administrator();
CREATE TRIGGER asm_reserve_first_admin_confirm
  BEFORE UPDATE OF email,email_confirmed_at ON auth.users FOR EACH ROW
  EXECUTE FUNCTION asm_private.reserve_first_administrator();
COMMIT;
