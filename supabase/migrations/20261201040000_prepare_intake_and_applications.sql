-- Préparation uniquement : ces tables ne sont pas encore raccordées aux formulaires.
-- Toute écriture passe par un futur service serveur validant identité, consentement,
-- règles métier, pièces jointes, antivirus, quotas et idempotence.
BEGIN;

-- Migration historique de novembre : conserver les intentions/demandes sans
-- les traiter comme des paiements confirmés ou consentements de production.
ALTER TABLE public.donations RENAME TO legacy_donation_intents;
ALTER TABLE public.volunteer_applications RENAME TO legacy_volunteer_applications;
DROP POLICY IF EXISTS "Anyone can submit a donation" ON public.legacy_donation_intents;
DROP POLICY IF EXISTS "Anyone can submit a volunteer application" ON public.legacy_volunteer_applications;
REVOKE ALL ON public.legacy_donation_intents,public.legacy_volunteer_applications FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.legacy_donation_intents,public.legacy_volunteer_applications TO service_role;

CREATE TABLE public.account_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 200),
  email text NOT NULL CHECK (length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  requested_space text NOT NULL CHECK (requested_space IN ('participant','donateur','commercial')),
  applicant_profile text CHECK (applicant_profile IN ('participant','soumissionnaire')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  consent_version text NOT NULL CHECK (length(btrim(consent_version)) BETWEEN 1 AND 100),
  consented_at timestamptz NOT NULL,
  idempotency_key uuid NOT NULL UNIQUE,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status='pending' AND reviewed_at IS NULL AND reviewed_by IS NULL) OR (status<>'pending' AND reviewed_at IS NOT NULL)),
  CHECK (status<>'approved' OR user_id IS NOT NULL),
  CHECK (applicant_profile IS NULL OR requested_space='participant')
);
CREATE UNIQUE INDEX account_requests_pending_email ON public.account_requests(lower(btrim(email))) WHERE status='pending';
CREATE INDEX account_requests_user ON public.account_requests(user_id,created_at DESC);

CREATE TABLE public.volunteer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 200),
  email text NOT NULL CHECK (length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','contacted','closed')),
  consent_version text NOT NULL CHECK (length(btrim(consent_version)) BETWEEN 1 AND 100),
  consented_at timestamptz NOT NULL,
  idempotency_key uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.newsletter_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  locale text NOT NULL CHECK (locale IN ('fr','en','de','es')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','subscribed','unsubscribed')),
  consent_version text NOT NULL CHECK (length(btrim(consent_version)) BETWEEN 1 AND 100),
  consented_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  -- Les jetons bruts ne doivent jamais être conservés. Calcul SHA-256 côté serveur.
  confirmation_token_hash text UNIQUE CHECK (confirmation_token_hash IS NULL OR confirmation_token_hash ~ '^[a-f0-9]{64}$'),
  confirmation_expires_at timestamptz,
  unsubscribe_token_hash text UNIQUE CHECK (unsubscribe_token_hash IS NULL OR unsubscribe_token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status<>'subscribed' OR confirmed_at IS NOT NULL),
  CHECK (status<>'unsubscribed' OR unsubscribed_at IS NOT NULL),
  CHECK ((confirmation_token_hash IS NULL)=(confirmation_expires_at IS NULL))
);
CREATE UNIQUE INDEX newsletter_email ON public.newsletter_subscriptions(lower(btrim(email)));

CREATE TABLE public.project_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  -- Snapshot conservé même si l’appel est retiré du catalogue.
  program_id bigint NOT NULL CHECK (program_id>0 AND program_id<=9007199254740991),
  program_title text NOT NULL CHECK (length(btrim(program_title)) BETWEEN 1 AND 20000),
  program_revision integer NOT NULL CHECK (program_revision>0),
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version=1),
  fields jsonb NOT NULL CHECK (jsonb_typeof(fields)='object' AND octet_length(fields::text)<=200000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','under_review','accepted','rejected','withdrawn')),
  consent_version text NOT NULL CHECK (length(btrim(consent_version)) BETWEEN 1 AND 100),
  consented_at timestamptz NOT NULL,
  submitted_at timestamptz,
  decision_at timestamptz,
  decision_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  idempotency_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id,idempotency_key),
  UNIQUE(id,owner_id),
  CHECK (status NOT IN ('submitted','under_review','accepted','rejected') OR submitted_at IS NOT NULL),
  CHECK (status NOT IN ('accepted','rejected') OR decision_at IS NOT NULL)
);
CREATE INDEX project_applications_owner_date ON public.project_applications(owner_id,created_at DESC,id);
CREATE INDEX project_applications_queue ON public.project_applications(status,submitted_at);
CREATE TABLE public.project_application_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('description','budget','registration','supporting')),
  original_name text NOT NULL CHECK (length(btrim(original_name)) BETWEEN 1 AND 200),
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  size_bytes integer NOT NULL CHECK (size_bytes>0 AND size_bytes<=5242880),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  storage_bucket text NOT NULL DEFAULT 'application-quarantine' CHECK (storage_bucket IN ('application-quarantine','application-documents')),
  -- Chemins non prédictibles et sans nom de fichier utilisateur.
  storage_path text NOT NULL CHECK (storage_path=(owner_id::text||'/'||application_id::text||'/'||id::text)),
  scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending','clean','rejected')),
  scanned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(application_id,owner_id) REFERENCES public.project_applications(id,owner_id) ON DELETE CASCADE,
  UNIQUE(storage_bucket,storage_path),
  CHECK ((scan_status='clean' AND storage_bucket='application-documents' AND scanned_at IS NOT NULL) OR (scan_status IN ('pending','rejected') AND storage_bucket='application-quarantine')),
  CHECK (scan_status<>'rejected' OR scanned_at IS NOT NULL)
);
CREATE INDEX project_application_files_parent ON public.project_application_files(application_id);

-- Pas de corps de message/fichiers ni de secret dans les événements.
CREATE TABLE public.application_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.project_applications(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('created','updated','submitted','under_review','accepted','rejected','withdrawn','file_scanned')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX application_events_parent ON public.application_events(application_id,created_at,id);

-- File serveur : worker à réaliser, aucun envoi n’est implémenté par cette table.
CREATE TABLE public.delivery_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient text NOT NULL CHECK (length(recipient)<=254 AND recipient ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  template text NOT NULL CHECK (template IN ('account_review','account_approved','account_rejected','application_received','newsletter_confirmation')),
  resource_id uuid NOT NULL,
  idempotency_key text NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts>=0 AND attempts<=20),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  -- Code expurgé, pas de réponse fournisseur brute pouvant contenir des secrets.
  last_error_code text CHECK (length(last_error_code)<=100),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status<>'sent' OR sent_at IS NOT NULL)
);
CREATE INDEX delivery_jobs_queue ON public.delivery_jobs(status,available_at);
CREATE TABLE public.payment_webhook_events (
  provider text NOT NULL CHECK (length(btrim(provider)) BETWEEN 1 AND 100),
  event_id text NOT NULL CHECK (length(btrim(event_id)) BETWEEN 1 AND 500),
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','failed')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  PRIMARY KEY(provider,event_id),
  CHECK (status<>'processed' OR processed_at IS NOT NULL)
);

-- Toutes les nouvelles tables sont fermées par défaut ; le frontend ne peut ni
-- auto-approuver un compte, ni simuler un dépôt distant, ni contourner un scan.
DO $$ DECLARE table_name text; BEGIN
  FOREACH table_name IN ARRAY ARRAY['account_requests','volunteer_applications','newsletter_subscriptions','project_applications','project_application_files','application_events','delivery_jobs','payment_webhook_events'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',table_name);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',table_name);
    -- service_role est un rôle Supabase exclusivement serveur, testé séparément.
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',table_name);
  END LOOP;
END; $$;
GRANT SELECT ON public.account_requests,public.volunteer_applications,public.project_applications,public.project_application_files,public.application_events TO authenticated;
-- La newsletter, les tâches d’envoi et les événements financiers restent serveur uniquement.
CREATE POLICY account_requests_read ON public.account_requests FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) OR public.cms_is_admin());
CREATE POLICY volunteers_admin_read ON public.volunteer_applications FOR SELECT TO authenticated USING (public.cms_is_admin());
CREATE POLICY project_applications_read ON public.project_applications FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()) OR public.cms_is_admin());
CREATE POLICY project_files_read ON public.project_application_files FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()) OR public.cms_is_admin());
CREATE POLICY application_events_read ON public.application_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.project_applications app WHERE app.id=application_id AND (app.owner_id=(SELECT auth.uid()) OR public.cms_is_admin())));

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES
 ('application-quarantine','application-quarantine',false,5242880,ARRAY['application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
 ('application-documents','application-documents',false,5242880,ARRAY['application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=EXCLUDED.file_size_limit,allowed_mime_types=EXCLUDED.allowed_mime_types;
-- Aucun INSERT/UPDATE/DELETE Storage client. Upload via serveur ou URL d'upload
-- signée à usage contrôlé ; seul le serveur déplace après analyse antivirus.
CREATE POLICY application_documents_read ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id='application-documents' AND EXISTS (
    SELECT 1 FROM public.project_application_files file
    WHERE file.storage_bucket=bucket_id AND file.storage_path=name AND file.scan_status='clean'
      AND (file.owner_id=(SELECT auth.uid()) OR public.cms_is_admin())
  )
);
COMMIT;
