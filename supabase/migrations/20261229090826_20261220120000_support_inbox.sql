/*
# Support inbox: private help-request storage without e-mail service

1. New Tables
   - `support_requests`: one row per help request submitted from the public
     form (name, email, phone, message, optional attachment name, status
     pending/in_progress/done, timestamps). Field lengths validated by CHECKs.
   - `support_request_files`: optional attachment binary (PDF/JPEG/PNG,
     1 B-2 MiB), one per request, deleted with it (ON DELETE CASCADE).
   - `support_request_throttle`: atomic rate-limit counters (per-IP hash and
     global), keys expire with their window.

2. Security
   - RLS enabled on all three tables; every direct grant revoked from
     PUBLIC/anon/authenticated. Only SELECT on support_requests is granted to
     authenticated, with an admin-only policy (cms_is_admin).
   - `submit_support_inbox` (SECURITY DEFINER, empty search_path): called only
     by the server API with the service role. Validates the request id, IP
     hash, all field lengths, attachment type/size, enforces atomic rate
     limits (4/IP per 15 min, 40/hour global), idempotent on the same id.
   - `set_support_request_status` and `get_support_request_file` (SECURITY
     DEFINER): admin-only guard inside the function; EXECUTE granted to
     authenticated, revoked from everyone else. No anon access anywhere.
   - Plaintext request content and files live in the DB, never returned to
     non-admin clients; the API layer performs origin/validation checks before
     calling the privileged RPC.
*/

CREATE TABLE public.support_requests (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (length(btrim(email)) BETWEEN 3 AND 254),
  phone text NOT NULL CHECK (length(btrim(phone)) BETWEEN 7 AND 32),
  message text NOT NULL CHECK (length(btrim(message)) BETWEEN 10 AND 5000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','done')),
  attachment_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_requests_created ON public.support_requests(created_at DESC, id);
CREATE TABLE public.support_request_files (
  request_id uuid PRIMARY KEY REFERENCES public.support_requests(id) ON DELETE CASCADE,
  content_type text NOT NULL CHECK (content_type IN ('application/pdf','image/jpeg','image/png')),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 2097152)
);
CREATE TABLE public.support_request_throttle (
  key text PRIMARY KEY,
  count integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX support_request_throttle_expiry ON public.support_request_throttle(expires_at);
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_request_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_request_throttle ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_requests, public.support_request_files, public.support_request_throttle FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.support_requests TO authenticated;
CREATE POLICY support_requests_admin_read ON public.support_requests FOR SELECT TO authenticated USING (public.cms_is_admin());

CREATE FUNCTION public.submit_support_inbox(
  p_id uuid, p_name text, p_email text, p_phone text, p_message text,
  p_file_name text, p_file_type text, p_file_content text, p_ip_hash text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ip integer; v_global integer; v_file bytea; v_existing public.support_requests%ROWTYPE;
BEGIN
  IF p_id IS NULL OR p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 2 AND 120 OR p_email IS NULL OR length(btrim(p_email)) NOT BETWEEN 3 AND 254 OR p_phone IS NULL OR length(btrim(p_phone)) NOT BETWEEN 7 AND 32 OR p_message IS NULL OR length(btrim(p_message)) NOT BETWEEN 10 AND 5000 THEN RAISE EXCEPTION 'invalid_request'; END IF;
  IF p_file_content IS NOT NULL THEN
    IF p_file_name IS NULL OR length(p_file_name) NOT BETWEEN 1 AND 180 OR p_file_type NOT IN ('application/pdf','image/jpeg','image/png') OR length(p_file_content) > 2796204 THEN RAISE EXCEPTION 'invalid_file'; END IF;
    v_file := decode(p_file_content, 'base64');
    IF octet_length(v_file) NOT BETWEEN 1 AND 2097152 THEN RAISE EXCEPTION 'invalid_file'; END IF;
  ELSIF p_file_name IS NOT NULL OR p_file_type IS NOT NULL THEN RAISE EXCEPTION 'invalid_file'; END IF;
  SELECT * INTO v_existing FROM public.support_requests WHERE id = p_id;
  IF FOUND THEN
    IF v_existing.name <> p_name OR v_existing.email <> p_email OR v_existing.phone <> p_phone OR v_existing.message <> p_message OR v_existing.attachment_name IS DISTINCT FROM p_file_name OR NOT (
      (v_file IS NULL AND NOT EXISTS (SELECT 1 FROM public.support_request_files WHERE request_id=p_id)) OR
      (v_file IS NOT NULL AND EXISTS (SELECT 1 FROM public.support_request_files WHERE request_id=p_id AND content_type=p_file_type AND content=v_file))
    ) THEN RAISE EXCEPTION 'id_conflict'; END IF;
    RETURN p_id;
  END IF;
  DELETE FROM public.support_request_throttle WHERE expires_at <= now();
  INSERT INTO public.support_request_throttle(key,count,expires_at) VALUES ('ip:' || p_ip_hash,1,now()+interval '15 minutes')
  ON CONFLICT (key) DO UPDATE SET count=CASE WHEN support_request_throttle.expires_at <= now() THEN 1 ELSE support_request_throttle.count+1 END, expires_at=CASE WHEN support_request_throttle.expires_at <= now() THEN now()+interval '15 minutes' ELSE support_request_throttle.expires_at END RETURNING count INTO v_ip;
  INSERT INTO public.support_request_throttle(key,count,expires_at) VALUES ('global',1,now()+interval '1 hour')
  ON CONFLICT (key) DO UPDATE SET count=CASE WHEN support_request_throttle.expires_at <= now() THEN 1 ELSE support_request_throttle.count+1 END, expires_at=CASE WHEN support_request_throttle.expires_at <= now() THEN now()+interval '1 hour' ELSE support_request_throttle.expires_at END RETURNING count INTO v_global;
  IF v_ip > 4 OR v_global > 40 THEN RAISE EXCEPTION 'rate_limited'; END IF;
  INSERT INTO public.support_requests(id,name,email,phone,message,attachment_name) VALUES(p_id,p_name,p_email,p_phone,p_message,p_file_name);
  IF v_file IS NOT NULL THEN INSERT INTO public.support_request_files(request_id,content_type,content) VALUES(p_id,p_file_type,v_file); END IF;
  RETURN p_id;
END;
$$;
CREATE FUNCTION public.set_support_request_status(p_id uuid, p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin() THEN RAISE EXCEPTION 'admin_required'; END IF;
  IF p_status NOT IN ('pending','in_progress','done') THEN RAISE EXCEPTION 'invalid_status'; END IF;
  UPDATE public.support_requests SET status=p_status,updated_at=now() WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
END;
$$;
CREATE FUNCTION public.get_support_request_file(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR NOT public.cms_is_admin() THEN RAISE EXCEPTION 'admin_required'; END IF;
  SELECT jsonb_build_object('name', r.attachment_name, 'type', f.content_type, 'content', encode(f.content,'base64')) INTO result FROM public.support_request_files f JOIN public.support_requests r ON r.id=f.request_id WHERE f.request_id=p_id;
  IF result IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_support_inbox(uuid,text,text,text,text,text,text,text,text), public.set_support_request_status(uuid,text), public.get_support_request_file(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_support_inbox(uuid,text,text,text,text,text,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_support_request_status(uuid,text), public.get_support_request_file(uuid) TO authenticated;
