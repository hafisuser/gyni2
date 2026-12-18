/*
# Lock internal database functions from direct browser access

1. Purpose
   The project's helper functions are only meant to run automatically behind
   the scenes (by table triggers or column checks). They were created with a
   lockdown that removed the default "PUBLIC" grant, but the platform
   re-grants execution rights to the anonymous and signed-in roles whenever a
   function is created or replaced. This allowed any visitor to call two
   elevated ("SECURITY DEFINER") helpers directly over the public API.

2. What changes
   - No tables, columns or rows are touched. No data is read or modified.
   - Execution ("EXECUTE") privilege is revoked from the anonymous role, the
     signed-in role and PUBLIC for 6 internal helpers:
     `cms_audit_write`, `cms_before_write`, `commercial_stamp_write`,
     `member_notify_admin_reply`, `member_stamp_message`, `member_stamp_read`.
   - The `service_role` (server-side worker) keeps execution rights.
   - Exception: `cms_is_admin` and `cms_valid_content` are invoked by
     row-level security policies and CHECK constraints on behalf of the
     calling user; they keep EXECUTE for anon and authenticated (see the
     follow-up migration 20261202161000). Both are SECURITY INVOKER and
     read-only, so direct RPC calls reveal nothing and change nothing.

3. Why this is safe
   - Triggers run with the table owner's rights, not the calling role's, so
     all existing behaviour (audit logging, version stamping, notifications)
     keeps working unchanged.
   - Check-constraint validators run inside the query engine and do not
     depend on these grants either.

4. Security impact
   - Closes direct RPC access to two SECURITY DEFINER functions
     (`cms_audit_write`, `member_notify_admin_reply`) flagged by the security
     advisor, and prevents information probing through the other helpers.
*/

REVOKE EXECUTE ON FUNCTION public.cms_audit_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cms_before_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.commercial_stamp_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.member_notify_admin_reply() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.member_stamp_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.member_stamp_read() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cms_audit_write() TO service_role;
GRANT EXECUTE ON FUNCTION public.cms_before_write() TO service_role;
GRANT EXECUTE ON FUNCTION public.commercial_stamp_write() TO service_role;
GRANT EXECUTE ON FUNCTION public.member_notify_admin_reply() TO service_role;
GRANT EXECUTE ON FUNCTION public.member_stamp_message() TO service_role;
GRANT EXECUTE ON FUNCTION public.member_stamp_read() TO service_role;
