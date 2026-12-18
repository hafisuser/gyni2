-- Contrôle en lecture seule : exécuter comme opérateur dans SQL Editor, après migrations.
-- Lève une erreur si la structure attendue ou les protections de base manquent.
-- Ne certifie PAS les parcours applicatifs, l'antivirus, SMTP ou les paiements.
BEGIN TRANSACTION READ ONLY;
DO $$
DECLARE target_name text; role_name text;
BEGIN
  FOREACH target_name IN ARRAY ARRAY['legacy_donation_intents','legacy_volunteer_applications','cms_campaigns','cms_project_calls','cms_audit_log','member_profiles','member_messages','member_notifications','donor_donations','commercial_contacts','commercial_goals','account_requests','volunteer_applications','newsletter_subscriptions','project_applications','project_application_files','application_events','delivery_jobs','payment_webhook_events'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=target_name AND c.relrowsecurity) THEN
      RAISE EXCEPTION 'Table absente ou RLS inactive : %',target_name;
    END IF;
    IF has_table_privilege('anon',format('public.%I',target_name),'INSERT,UPDATE,DELETE,TRUNCATE') THEN RAISE EXCEPTION 'Écriture anonyme dangereuse : %',target_name; END IF;
  END LOOP;
  FOREACH target_name IN ARRAY ARRAY['legacy_donation_intents','legacy_volunteer_applications','account_requests','volunteer_applications','newsletter_subscriptions','project_applications','project_application_files','application_events','delivery_jobs','payment_webhook_events','donor_donations'] LOOP
    IF has_table_privilege('authenticated',format('public.%I',target_name),'INSERT,UPDATE,DELETE,TRUNCATE') THEN RAISE EXCEPTION 'Écriture navigateur interdite : %',target_name; END IF;
  END LOOP;
  FOREACH target_name IN ARRAY ARRAY['profile-photos','application-quarantine','application-documents'] LOOP
    IF NOT EXISTS (SELECT 1 FROM storage.buckets b WHERE b.id=target_name AND NOT b.public AND b.file_size_limit IS NOT NULL AND b.allowed_mime_types IS NOT NULL) THEN RAISE EXCEPTION 'Bucket manquant ou non protégé : %',target_name; END IF;
  END LOOP;
  FOREACH target_name IN ARRAY ARRAY['legacy_donation_intents','legacy_volunteer_applications','newsletter_subscriptions','delivery_jobs','payment_webhook_events'] LOOP
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_table_privilege(role_name,format('public.%I',target_name),'SELECT') THEN RAISE EXCEPTION 'Lecture privée exposée : %',target_name; END IF;
    END LOOP;
  END LOOP;
  -- Fonctions internes (déclencheurs/validations) : aucune exécution navigateur.
  -- Exception volontaire : cms_is_admin et cms_valid_content sont invoquées par
  -- les politiques RLS / contraintes CHECK pour le compte de l'appelant.
  FOREACH target_name IN ARRAY ARRAY['cms_audit_write()','cms_before_write()','commercial_stamp_write()','member_notify_admin_reply()','member_stamp_message()','member_stamp_read()'] LOOP
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_function_privilege(role_name,format('public.%s',target_name),'EXECUTE') THEN RAISE EXCEPTION 'Fonction interne exposable via RPC : %',target_name; END IF;
    END LOOP;
    IF NOT has_function_privilege('service_role',format('public.%s',target_name),'EXECUTE') THEN RAISE EXCEPTION 'Fonction interne inaccessible au service : %',target_name; END IF;
  END LOOP;
  -- Ces fonctions doivent rester appelables par RLS/CHECK, sans élévation.
  FOREACH target_name IN ARRAY ARRAY['cms_is_admin()','cms_valid_content(text,jsonb)'] LOOP
    IF EXISTS (SELECT 1 FROM pg_proc WHERE oid=format('public.%s',target_name)::regprocedure AND prosecdef) THEN
      RAISE EXCEPTION 'Fonction de politique/validation avec élévation inattendue : %',target_name;
    END IF;
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF NOT has_function_privilege(role_name,format('public.%s',target_name),'EXECUTE') THEN
        RAISE EXCEPTION 'Fonction de politique/validation inaccessible à % : %',role_name,target_name;
      END IF;
    END LOOP;
  END LOOP;
END $$;
SELECT 'Structure et privilèges contrôlés ; recette hébergée encore obligatoire.' AS resultat;
COMMIT;
