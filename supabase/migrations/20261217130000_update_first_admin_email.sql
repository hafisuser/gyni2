-- Changement de l'adresse réservée sans réarmer ou modifier un compte existant.
BEGIN;
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE current_state text;
BEGIN
  SELECT state INTO STRICT current_state FROM asm_private.first_admin_bootstrap WHERE singleton FOR UPDATE;
  IF current_state NOT IN ('armed', 'blocked_existing_users') THEN
    RAISE EXCEPTION 'Une réservation admin est déjà en cours ou consommée : intervention opérateur nécessaire, aucun changement automatique.';
  END IF;
  IF current_state = 'armed' AND EXISTS (SELECT 1 FROM auth.users) THEN
    RAISE EXCEPTION 'Des utilisateurs existent alors que la réservation est armée : vérification opérateur nécessaire.';
  END IF;
END;
$$;
ALTER TABLE asm_private.first_admin_bootstrap DROP CONSTRAINT first_admin_bootstrap_reserved_email_check;
UPDATE asm_private.first_admin_bootstrap SET reserved_email = 'contact@as-mondial.com' WHERE singleton;
ALTER TABLE asm_private.first_admin_bootstrap ADD CONSTRAINT first_admin_bootstrap_reserved_email_check CHECK (reserved_email = 'contact@as-mondial.com');
COMMIT;
