-- Profil privé, messagerie participant/admin et notifications internes.
-- Dépend de cms_is_admin() créée par la migration des catalogues.
BEGIN;

CREATE TABLE public.member_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  avatar_path text CHECK (avatar_path IS NULL OR avatar_path ~ ('^' || user_id::text || '/[0-9a-f-]+[.]jpg$')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.member_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_name text NOT NULL CHECK (length(btrim(owner_name)) BETWEEN 1 AND 200),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name text NOT NULL CHECK (length(btrim(sender_name)) BETWEEN 1 AND 200),
  sender_role text NOT NULL CHECK (sender_role IN ('participant','admin')),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_messages_owner_date ON public.member_messages(owner_id,created_at,id);
CREATE TABLE public.member_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id uuid NOT NULL UNIQUE REFERENCES public.member_messages(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX member_notifications_owner_date ON public.member_notifications(owner_id,created_at DESC);

CREATE OR REPLACE FUNCTION public.member_stamp_message()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.created_at := clock_timestamp();
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.member_notify_admin_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.sender_role = 'admin' THEN
    INSERT INTO public.member_notifications(owner_id,message_id,title,body,created_at)
    VALUES (NEW.owner_id,NEW.id,'Réponse de l’administration',left(NEW.body,180),NEW.created_at);
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.member_stamp_read()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  -- Seul read_at est modifiable ; les données d’origine sont immuables.
  NEW.read_at := coalesce(OLD.read_at,clock_timestamp());
  RETURN NEW;
END;
$$;
CREATE TRIGGER member_message_date BEFORE INSERT ON public.member_messages FOR EACH ROW EXECUTE FUNCTION public.member_stamp_message();
CREATE TRIGGER member_admin_reply AFTER INSERT ON public.member_messages FOR EACH ROW EXECUTE FUNCTION public.member_notify_admin_reply();
CREATE TRIGGER member_notification_read BEFORE UPDATE ON public.member_notifications FOR EACH ROW EXECUTE FUNCTION public.member_stamp_read();

ALTER TABLE public.member_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_profiles,public.member_messages,public.member_notifications FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.member_profiles TO authenticated;
GRANT SELECT,INSERT ON public.member_messages TO authenticated;
GRANT SELECT ON public.member_notifications TO authenticated;
GRANT UPDATE(read_at) ON public.member_notifications TO authenticated;
CREATE POLICY member_own_profile_read ON public.member_profiles FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
CREATE POLICY member_own_profile_insert ON public.member_profiles FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY member_own_profile_update ON public.member_profiles FOR UPDATE TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY member_messages_read ON public.member_messages FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()) OR public.cms_is_admin());
CREATE POLICY member_messages_send ON public.member_messages FOR INSERT TO authenticated WITH CHECK (
  sender_id=(SELECT auth.uid()) AND (
    (public.cms_is_admin() AND sender_role='admin') OR
    (NOT public.cms_is_admin() AND coalesce(auth.jwt()->'app_metadata'->>'space','participant')='participant' AND sender_role='participant' AND owner_id=(SELECT auth.uid()))
  )
);
CREATE POLICY member_notifications_read ON public.member_notifications FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY member_notifications_mark ON public.member_notifications FOR UPDATE TO authenticated USING (owner_id=(SELECT auth.uid())) WITH CHECK (owner_id=(SELECT auth.uid()));
REVOKE ALL ON FUNCTION public.member_stamp_message(),public.member_notify_admin_reply(),public.member_stamp_read() FROM PUBLIC;

-- Bucket privé. Le navigateur ne reçoit que des URL signées temporaires.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('profile-photos','profile-photos',false,300000,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=EXCLUDED.file_size_limit,allowed_mime_types=EXCLUDED.allowed_mime_types;
CREATE POLICY member_photo_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='profile-photos' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
CREATE POLICY member_photo_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='profile-photos' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND name ~ '/[0-9a-f-]+[.]jpg$');
CREATE POLICY member_photo_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='profile-photos' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
COMMIT;
