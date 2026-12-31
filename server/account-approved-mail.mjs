import { createClient } from '@supabase/supabase-js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const email = /^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/;
function response(res, status, code) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(status === 200 ? { ok: true } : { ok: false, code }));
}
async function readBody(req) {
  if (req.body !== undefined) {
    const text = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
    if (Buffer.byteLength(text) > 1024) throw new Error('size');
    return JSON.parse(text);
  }
  let length = 0; const parts = [];
  for await (const chunk of req) { const part = Buffer.from(chunk); length += part.length; if (length > 1024) throw new Error('size'); parts.push(part); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
/** L'envoi ne remplace jamais la décision de la base ; seul un admin confirmé peut le demander. */
export function createAccountApprovedMailHandler({ env = process.env, clientFactory = createClient, fetcher = fetch } = {}) {
  return async (req, res) => {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return response(res, 405, 'method_not_allowed'); }
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return response(res, 415, 'invalid_request');
    const origins = (env.CONTACT_ALLOWED_ORIGINS ?? '').split(',').map(x => x.trim()).filter(Boolean);
    if (!origins.includes(req.headers.origin) || req.headers['sec-fetch-site'] === 'cross-site') return response(res, 403, 'forbidden');
    const bearer = /^Bearer ([^\s]+)$/.exec(req.headers.authorization ?? '');
    if (!bearer) return response(res, 401, 'unauthorized');
    let body; try { body = await readBody(req); } catch { return response(res, 400, 'invalid_request'); }
    if (!body || typeof body.id !== 'string' || !uuid.test(body.id)) return response(res, 400, 'invalid_request');
    try {
      const url = new URL(env.SUPPORT_DATABASE_URL ?? '');
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash || !env.SUPPORT_DATABASE_SECRET_KEY || !/^re_[A-Za-z0-9_-]+$/.test(env.RESEND_API_KEY ?? '') || !email.test(env.CONTACT_MAIL_FROM ?? '')) return response(res, 503, 'unavailable');
      const origin = new URL(req.headers.origin);
      if (origin.protocol !== 'https:' || origin.origin !== req.headers.origin) return response(res, 403, 'forbidden');
      const client = clientFactory(url.origin, env.SUPPORT_DATABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: auth, error: authError } = await client.auth.getUser(bearer[1]);
      if (authError || !auth?.user || auth.user.is_anonymous || !auth.user.email_confirmed_at || auth.user.app_metadata?.role !== 'admin') return response(res, 403, 'forbidden');
      const { data: request, error: dbError } = await client.from('account_requests').select('id,email,status,user_id').eq('id', body.id).maybeSingle();
      if (dbError) return response(res, 503, 'unavailable');
      if (!request || request.status !== 'approved' || !request.user_id) return response(res, 404, 'not_found');
      const { data: target, error: userError } = await client.auth.admin.getUserById(request.user_id);
      if (userError) return response(res, 503, 'unavailable');
      if (!target?.user?.email_confirmed_at || target.user.email?.toLowerCase() !== request.email?.toLowerCase() || !email.test(request.email ?? '')) return response(res, 409, 'not_verified');
      const result = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `account-approved/${body.id}` },
        body: JSON.stringify({ from: env.CONTACT_MAIL_FROM, to: [request.email], subject: 'Votre compte Amour Solidarité Mondial est validé', text: `Bonjour,\n\nVotre inscription a été validée par l’administration d’Amour Solidarité Mondial. Vous pouvez maintenant vous connecter :\n${origin.origin}/connexion\n\nL’équipe Amour Solidarité Mondial` }),
        signal: AbortSignal.timeout(10000),
      });
      if (!result.ok) return response(res, 503, 'delivery_unconfirmed');
      return response(res, 200);
    } catch { return response(res, 503, 'delivery_unconfirmed'); }
  };
}
