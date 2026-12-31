/*
# Update reserved first administrator email

1. What changes
   - Updates the reserved first-administrator address in
     asm_private.first_admin_bootstrap from contact@amour-solidarite.org to
     contact@as-mondial.com, so the next (first) signup with the new address
     reserves the admin role.

2. Safety conditions (fail loudly, change nothing otherwise)
   - Only runs when the bootstrap state is 'armed' or 'blocked_existing_users'
     (no reservation in progress or consumed).
   - If state is 'armed', auth.users must be empty.
   - Never re-arms a consumed rule, never promotes an existing account, never
     creates a user or sends an email.

3. Security
   - Table asm_private.first_admin_bootstrap stays private (no grants, RLS on).
   - The reserved address is public information; the admin role is granted
     only after Supabase Auth email confirmation (trigger from the initial
     reservation migration, unchanged).
*/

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
