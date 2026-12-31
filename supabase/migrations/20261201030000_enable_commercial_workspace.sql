-- CRM privé de chaque compte commercial ; aucun chiffre de paiement n'est créé ici.
BEGIN;
ALTER TABLE public.member_messages DROP CONSTRAINT member_messages_sender_role_check;
ALTER TABLE public.member_messages ADD CONSTRAINT member_messages_sender_role_check CHECK (sender_role IN ('participant','donateur','commercial','admin'));
DROP POLICY member_messages_send ON public.member_messages;
CREATE POLICY member_messages_send ON public.member_messages FOR INSERT TO authenticated WITH CHECK (
  sender_id=(SELECT auth.uid()) AND (
    (public.cms_is_admin() AND sender_role='admin') OR
    (NOT public.cms_is_admin() AND owner_id=(SELECT auth.uid()) AND (
      (coalesce(auth.jwt()->'app_metadata'->>'space','participant')='participant' AND sender_role='participant') OR
      (auth.jwt()->'app_metadata'->>'space'='donateur' AND sender_role='donateur') OR
      (auth.jwt()->'app_metadata'->>'space'='commercial' AND sender_role='commercial')
    ))
  )
);

CREATE TABLE public.commercial_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization text NOT NULL CHECK (length(btrim(organization)) BETWEEN 1 AND 200),
  contact_name text NOT NULL DEFAULT '' CHECK (length(contact_name)<=200),
  email text NOT NULL DEFAULT '' CHECK (length(email)<=200 AND (email='' OR email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
  phone text NOT NULL DEFAULT '' CHECK (length(phone)<=200),
  sector text NOT NULL DEFAULT '' CHECK (length(sector)<=200),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount>=0 AND amount<=1000000000),
  stage text NOT NULL DEFAULT 'prospecting' CHECK (stage IN ('prospecting','proposal','negotiation','signed','lost')),
  notes text NOT NULL DEFAULT '' CHECK (length(notes)<=4000),
  next_followup date,
  signed_on date,
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commercial_signature_date CHECK ((stage='signed')=(signed_on IS NOT NULL)),
  CONSTRAINT commercial_followup_date CHECK (next_followup IS NULL OR next_followup BETWEEN '0001-01-01'::date AND '9999-12-31'::date),
  CONSTRAINT commercial_signed_date CHECK (signed_on IS NULL OR signed_on BETWEEN '0001-01-01'::date AND '9999-12-31'::date)
);
CREATE INDEX commercial_contacts_owner_stage ON public.commercial_contacts(owner_id,stage);
CREATE INDEX commercial_contacts_owner_followup ON public.commercial_contacts(owner_id,next_followup);
CREATE TABLE public.commercial_goals (
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month date NOT NULL CHECK (extract(day FROM month)=1 AND month BETWEEN '0001-01-01'::date AND '9999-12-31'::date),
  amount numeric(12,2) NOT NULL CHECK (amount>0 AND amount<=1000000000),
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id,month)
);
CREATE OR REPLACE FUNCTION public.commercial_stamp_write()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.owner_id<>OLD.owner_id OR NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'Owner or revision changed'; END IF;
    IF TG_TABLE_NAME='commercial_contacts' THEN
      IF NEW.id<>OLD.id THEN RAISE EXCEPTION 'Id cannot change'; END IF;
      NEW.created_at:=OLD.created_at;
    ELSE
      IF NEW.month<>OLD.month THEN RAISE EXCEPTION 'Month cannot change'; END IF;
    END IF;
  ELSIF NEW.revision<>1 THEN RAISE EXCEPTION 'Initial revision must be 1';
  ELSIF TG_TABLE_NAME='commercial_contacts' THEN NEW.created_at:=clock_timestamp();
  END IF;
  NEW.updated_at:=clock_timestamp();
  RETURN NEW;
END;
$$;
CREATE TRIGGER commercial_contact_version BEFORE INSERT OR UPDATE ON public.commercial_contacts FOR EACH ROW EXECUTE FUNCTION public.commercial_stamp_write();
CREATE TRIGGER commercial_goal_version BEFORE INSERT OR UPDATE ON public.commercial_goals FOR EACH ROW EXECUTE FUNCTION public.commercial_stamp_write();
REVOKE ALL ON FUNCTION public.commercial_stamp_write() FROM PUBLIC;
ALTER TABLE public.commercial_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_goals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.commercial_contacts,public.commercial_goals FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.commercial_contacts TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.commercial_goals TO authenticated;
CREATE POLICY commercial_contacts_own ON public.commercial_contacts FOR ALL TO authenticated
  USING (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial')
  WITH CHECK (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial');
CREATE POLICY commercial_goals_read ON public.commercial_goals FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial');
CREATE POLICY commercial_goals_insert ON public.commercial_goals FOR INSERT TO authenticated WITH CHECK (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial');
CREATE POLICY commercial_goals_update ON public.commercial_goals FOR UPDATE TO authenticated USING (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial') WITH CHECK (owner_id=(SELECT auth.uid()) AND auth.jwt()->'app_metadata'->>'space'='commercial');
COMMIT;
