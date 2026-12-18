-- Opérateur SQL uniquement. Lecture seule, aucun compte créé ni rôle attribué.
-- À exécuter après la migration 20261201050000, avant/après l’inscription réservée.
BEGIN TRANSACTION READ ONLY;
DO $$
DECLARE client_role text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='asm_private' AND c.relname='first_admin_bootstrap' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'Protection premier administrateur absente ou RLS inactive.'; END IF;
  IF (SELECT count(*) FROM asm_private.first_admin_bootstrap)<>1 THEN
    RAISE EXCEPTION 'État singleton du premier administrateur invalide.';
  END IF;
  FOREACH client_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF has_schema_privilege(client_role,'asm_private','USAGE')
       OR has_table_privilege(client_role,'asm_private.first_admin_bootstrap','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
       OR has_function_privilege(client_role,'asm_private.reserve_first_administrator()','EXECUTE') THEN
      RAISE EXCEPTION 'Bootstrap exposé au rôle %.',client_role;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_trigger t
      WHERE t.tgrelid='auth.users'::regclass AND NOT t.tgisinternal
        AND t.tgname IN ('asm_reserve_first_admin_insert','asm_reserve_first_admin_confirm')
        AND t.tgenabled='O' AND t.tgfoid='asm_private.reserve_first_administrator()'::regprocedure)<>2 THEN
    RAISE EXCEPTION 'Déclencheurs de réservation/confirmation absents ou désactivés.';
  END IF;
END; $$;
SELECT
  setup.reserved_email AS adresse_reservee,
  setup.state AS etat,
  setup.reserved_user_id AS compte_reserve,
  setup.reserved_at AS reserve_le,
  setup.completed_at AS initialise_le,
  (member.id IS NOT NULL) AS compte_existant,
  (member.email_confirmed_at IS NOT NULL) AS email_confirme,
  coalesce(member.raw_app_meta_data->>'role'='admin',false) AS role_admin_actuel,
  CASE setup.state
    WHEN 'armed' THEN 'Prêt : première inscription réservée, confirmation e-mail obligatoire.'
    WHEN 'pending_confirmation' THEN 'Réservé : confirmer l’adresse du compte existant ; ne pas le supprimer pour recommencer.'
    WHEN 'completed' THEN 'Règle consommée définitivement ; une suppression ou révocation ne la réactive pas.'
    ELSE 'Bloqué : Auth contenait déjà des utilisateurs lors de l’installation ; revue opérateur nécessaire.'
  END AS diagnostic
FROM asm_private.first_admin_bootstrap setup
LEFT JOIN auth.users member ON member.id=setup.reserved_user_id;
COMMIT;
