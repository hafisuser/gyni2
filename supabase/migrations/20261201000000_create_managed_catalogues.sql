-- Catalogues publics, écriture réservée au rôle admin dans app_metadata.
-- Aucune clé service_role n'est nécessaire dans le navigateur.
BEGIN;

CREATE OR REPLACE FUNCTION public.cms_is_admin()
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.cms_valid_content(kind text, content jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE field text; language text; value jsonb;
BEGIN
  IF jsonb_typeof(content) IS DISTINCT FROM 'object' OR content ? 'id' OR octet_length(content::text) > 2000000 THEN RETURN false; END IF;
  IF jsonb_typeof(content->'image') IS DISTINCT FROM 'string'
    OR NOT ((content->>'image') ~ '^/[^/[:space:]\\][^[:space:]\\]*$' OR (content->>'image') ~ '^https://[^[:space:]\\]+$') THEN RETURN false; END IF;
  IF kind = 'campaigns' THEN
    IF NOT coalesce(content->>'category' IN ('environment','education','water','health','solidarity'), false) THEN RETURN false; END IF;
    FOREACH field IN ARRAY ARRAY['name','role','quote','description','date','mentor','cta'] LOOP
      IF jsonb_typeof(content->field) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
      FOREACH language IN ARRAY ARRAY['fr','en','de','es'] LOOP
        IF jsonb_typeof(content->field->language) IS DISTINCT FROM 'string' OR length(btrim(content->field->>language)) = 0 OR length(content->field->>language) > 20000 THEN RETURN false; END IF;
      END LOOP;
    END LOOP;
    FOREACH field IN ARRAY ARRAY['goal','raised','supporters','daysLeft'] LOOP
      IF jsonb_typeof(content->field) IS DISTINCT FROM 'number' OR (content->>field)::numeric < 0 OR (content->>field)::numeric > 9007199254740991 THEN RETURN false; END IF;
    END LOOP;
    IF (content->>'goal')::numeric < 0.01 OR jsonb_typeof(content->'featured') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
    IF (content->>'supporters')::numeric <> trunc((content->>'supporters')::numeric) OR (content->>'daysLeft')::numeric <> trunc((content->>'daysLeft')::numeric) THEN RETURN false; END IF;
  ELSIF kind = 'project_calls' THEN
    IF NOT coalesce(content->>'category' IN ('solidarity','health','energy','food','digital','logistics','strategic'), false) THEN RETURN false; END IF;
    FOREACH field IN ARRAY ARRAY['title','summary','imageAlt','funding'] LOOP
      IF jsonb_typeof(content->field) IS DISTINCT FROM 'string' OR length(btrim(content->>field)) = 0 OR length(content->>field) > 20000 THEN RETURN false; END IF;
    END LOOP;
    IF jsonb_typeof(content->'budget') IS DISTINCT FROM 'number' OR (content->>'budget')::numeric < 0.01 OR (content->>'budget')::numeric > 9007199254740991 THEN RETURN false; END IF;
    FOREACH field IN ARRAY ARRAY['applicants','eligibleProjects','conditions'] LOOP
      IF jsonb_typeof(content->field) IS DISTINCT FROM 'array' OR jsonb_array_length(content->field) = 0 OR jsonb_array_length(content->field) > 200 THEN RETURN false; END IF;
      FOR value IN SELECT * FROM jsonb_array_elements(content->field) LOOP
        IF jsonb_typeof(value) IS DISTINCT FROM 'string' OR length(btrim(value #>> '{}')) = 0 OR length(value #>> '{}') > 20000 THEN RETURN false; END IF;
      END LOOP;
    END LOOP;
    FOREACH field IN ARRAY ARRAY['applicantIntro','projectIntro','impactDuration','conclusion'] LOOP
      IF content ? field AND (jsonb_typeof(content->field) IS DISTINCT FROM 'string' OR length(content->>field) > 20000) THEN RETURN false; END IF;
    END LOOP;
    IF content ? 'fundingRange' THEN
      value := content->'fundingRange';
      IF jsonb_typeof(value) IS DISTINCT FROM 'object' OR jsonb_typeof(value->'min') IS DISTINCT FROM 'number' OR jsonb_typeof(value->'max') IS DISTINCT FROM 'number'
        OR NOT coalesce(value->>'unit' IN ('projet','projet ou consortium','consortium'),false) THEN RETURN false; END IF;
      IF (value->>'min')::numeric < 0 OR (value->>'max')::numeric < 0.01 OR (value->>'min')::numeric > (value->>'max')::numeric OR (value->>'max')::numeric > 9007199254740991 THEN RETURN false; END IF;
    END IF;
  ELSE RETURN false;
  END IF;
  RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

CREATE TABLE public.cms_campaigns (
  id bigint PRIMARY KEY CHECK (id > 0 AND id <= 9007199254740991),
  content jsonb NOT NULL CHECK (public.cms_valid_content('campaigns', content)),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
CREATE TABLE public.cms_project_calls (
  id bigint PRIMARY KEY CHECK (id > 0 AND id <= 9007199254740991),
  content jsonb NOT NULL CHECK (public.cms_valid_content('project_calls', content)),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
CREATE TABLE public.cms_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  content_id bigint NOT NULL,
  operation text NOT NULL,
  actor_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  old_row jsonb,
  new_row jsonb
);

CREATE OR REPLACE FUNCTION public.cms_before_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id <> OLD.id OR NEW.revision <> OLD.revision + 1 THEN RAISE EXCEPTION 'Invalid id or revision'; END IF;
    NEW.created_at := OLD.created_at;
  ELSIF NEW.revision <> 1 THEN RAISE EXCEPTION 'Initial revision must be 1';
  END IF;
  NEW.updated_at := clock_timestamp();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.cms_audit_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.cms_audit_log(table_name,content_id,operation,actor_id,old_row,new_row)
  VALUES (TG_TABLE_NAME,coalesce(NEW.id,OLD.id),TG_OP,auth.uid(),CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN coalesce(NEW,OLD);
END;
$$;
CREATE TRIGGER cms_campaigns_version BEFORE INSERT OR UPDATE ON public.cms_campaigns FOR EACH ROW EXECUTE FUNCTION public.cms_before_write();
CREATE TRIGGER cms_projects_version BEFORE INSERT OR UPDATE ON public.cms_project_calls FOR EACH ROW EXECUTE FUNCTION public.cms_before_write();
CREATE TRIGGER cms_campaigns_audit AFTER INSERT OR UPDATE OR DELETE ON public.cms_campaigns FOR EACH ROW EXECUTE FUNCTION public.cms_audit_write();
CREATE TRIGGER cms_projects_audit AFTER INSERT OR UPDATE OR DELETE ON public.cms_project_calls FOR EACH ROW EXECUTE FUNCTION public.cms_audit_write();

ALTER TABLE public.cms_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_project_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cms_campaigns, public.cms_project_calls, public.cms_audit_log FROM anon, authenticated;
GRANT SELECT ON public.cms_campaigns, public.cms_project_calls TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cms_campaigns, public.cms_project_calls TO authenticated;
GRANT SELECT ON public.cms_audit_log TO authenticated;
CREATE POLICY cms_campaigns_public_read ON public.cms_campaigns FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY cms_campaigns_admin_insert ON public.cms_campaigns FOR INSERT TO authenticated WITH CHECK (public.cms_is_admin());
CREATE POLICY cms_campaigns_admin_update ON public.cms_campaigns FOR UPDATE TO authenticated USING (public.cms_is_admin()) WITH CHECK (public.cms_is_admin());
CREATE POLICY cms_campaigns_admin_delete ON public.cms_campaigns FOR DELETE TO authenticated USING (public.cms_is_admin());
CREATE POLICY cms_projects_public_read ON public.cms_project_calls FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY cms_projects_admin_insert ON public.cms_project_calls FOR INSERT TO authenticated WITH CHECK (public.cms_is_admin());
CREATE POLICY cms_projects_admin_update ON public.cms_project_calls FOR UPDATE TO authenticated USING (public.cms_is_admin()) WITH CHECK (public.cms_is_admin());
CREATE POLICY cms_projects_admin_delete ON public.cms_project_calls FOR DELETE TO authenticated USING (public.cms_is_admin());
CREATE POLICY cms_audit_admin_read ON public.cms_audit_log FOR SELECT TO authenticated USING (public.cms_is_admin());
REVOKE ALL ON FUNCTION public.cms_before_write(), public.cms_audit_write() FROM PUBLIC;
COMMIT;
