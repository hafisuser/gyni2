/*
# Restore execution needed by row-security rules and column checks

1. Problem
   The previous migration (lock_internal_functions) revoked EXECUTE on all
   eight helper functions. Two of them, however, are not merely trigger
   helpers: the database itself invokes them on behalf of users at query
   time.
   - `cms_is_admin()` is called inside many row-level security policies
     (member messages, donations, CRM, account requests, applications...).
   - `cms_valid_content(text, jsonb)` is called by CHECK constraints on the
     catalogue tables when content is written.
   For these two, PostgreSQL checks the EXECUTE privilege against the
   calling user at each query. Revoking it from `authenticated` made every
   affected policy fail with "permission denied for function cms_is_admin",
   breaking member/donor/admin reads.

2. What changes
   - Grants EXECUTE back on `cms_is_admin()` and `cms_valid_content(text, jsonb)`
     to `anon` and `authenticated` (and keeps it on `service_role`).
   - This is safe: both functions are SECURITY INVOKER (they run with the
     caller's own rights, read only the caller's own JWT / validate JSON),
     so calling them directly over RPC reveals nothing and changes nothing.
   - The six genuinely internal functions (two SECURITY DEFINER and four
     trigger helpers) remain locked down as intended.

3. Security impact
   - Fixes the functional regression while keeping the advisor-flagged
     SECURITY DEFINER functions inaccessible to browsers.
*/

GRANT EXECUTE ON FUNCTION public.cms_is_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cms_valid_content(text, jsonb) TO anon, authenticated, service_role;
