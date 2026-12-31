import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import { SUPPORT_MAX_BODY_BYTES, validateSupportFields } from '../src/lib/supportRequest.mjs';
import { decodeSupportAttachment } from './support-request.mjs';

function configFrom(env) {
  const origins = (env.CONTACT_ALLOWED_ORIGINS ?? '').split(',').map(v => v.trim()).filter(Boolean);
  try {
    if (!origins.length || !origins.every(value => { const u = new URL(value); return u.origin === value && (u.protocol === 'https:' || (!env.VERCEL && u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname))); })) return null;
    const url = new URL(env.SUPPORT_DATABASE_URL ?? '');
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    if (!env.SUPPORT_DATABASE_SECRET_KEY || (env.CONTACT_RATE_LIMIT_SALT ?? '').length < 32) return null;
    return { origins, url: url.origin, key: env.SUPPORT_DATABASE_SECRET_KEY, salt: env.CONTACT_RATE_LIMIT_SALT };
  } catch { return null; }
}
function reply(res, status, code) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(status === 200 ? { ok: true } : { ok: false, code }));
}
async function bodyOf(req) {
  if (req.headers['content-length'] && (!/^\d+$/.test(req.headers['content-length']) || Number(req.headers['content-length']) > SUPPORT_MAX_BODY_BYTES)) throw new Error('too_large');
  let text;
  if (req.body !== undefined) text = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
  else {
    const parts = []; let size = 0;
    for await (const chunk of req) { const part = Buffer.from(chunk); size += part.length; if (size > SUPPORT_MAX_BODY_BYTES) throw new Error('too_large'); parts.push(part); }
    text = Buffer.concat(parts).toString('utf8');
  }
  if (Buffer.byteLength(text) > SUPPORT_MAX_BODY_BYTES) throw new Error('too_large');
  return JSON.parse(text);
}
/** Dépendances injectables : aucun transport réseau dans les tests. */
export function createSupportInboxHandler({ env = process.env, clientFactory = createClient, logger = console } = {}) {
  // Les journaux ne contiennent jamais les données du formulaire, les clés ou les erreurs brutes.
  const report = (category) => logger.error(`[support-inbox] ${category}`);
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, nosnippet');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(res, 405, 'method_not_allowed'); }
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return reply(res, 415, 'invalid_request');
    const config = configFrom(env);
    if (!config) { report('configuration_invalide'); return reply(res, 503, 'unavailable'); }
    if (!config.origins.includes(req.headers.origin) || req.headers['sec-fetch-site'] === 'cross-site') return reply(res, 403, 'forbidden');
    const ip = env.VERCEL ? req.headers['x-vercel-forwarded-for'] : req.socket?.remoteAddress;
    if (typeof ip !== 'string' || !isIP(ip)) { report('ip_plateforme_absente_ou_invalide'); return reply(res, 503, 'unavailable'); }
    let body;
    try { body = await bodyOf(req); } catch (error) { return reply(res, error.message === 'too_large' ? 413 : 400, error.message === 'too_large' ? 'too_large' : 'invalid_request'); }
    const checked = validateSupportFields(body);
    if (checked.error) return reply(res, 400, checked.error);
    let attachment;
    try { attachment = decodeSupportAttachment(body.attachment); } catch { return reply(res, 400, 'invalid_file'); }
    try {
      const client = clientFactory(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await client.rpc('submit_support_inbox', {
        p_id: checked.value.requestId, p_name: checked.value.name, p_email: checked.value.email,
        p_phone: checked.value.phone, p_message: checked.value.message,
        p_file_name: attachment?.filename ?? null, p_file_type: attachment?.content_type ?? null,
        p_file_content: attachment?.content ?? null,
        p_ip_hash: createHmac('sha256', config.salt).update(ip).digest('hex'),
      });
      if (error) {
        if (error.message?.includes('rate_limited')) { res.setHeader('Retry-After', '900'); return reply(res, 429, 'rate_limited'); }
        if (error.message?.includes('id_conflict')) return reply(res, 409, 'invalid_request');
        const knownCodes = ['PGRST202', 'PGRST301', 'PGRST302', '42501', '42883', '42P01'];
        report(knownCodes.includes(error.code) ? `base_${error.code}` : 'base_erreur');
        return reply(res, 503, 'unavailable');
      }
      return reply(res, 200);
    } catch { report('connexion_ou_exception'); return reply(res, 503, 'unavailable'); }
  };
}
