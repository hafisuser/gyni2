import { createHash, createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import {
  SUPPORT_ADMIN_EMAIL,
  SUPPORT_MAX_BODY_BYTES,
  validateSupportFields,
  validateSupportFile,
  safeSupportFilename,
} from '../src/lib/supportRequest.mjs';

// Compteurs atomiques distribués : aucune dépendance à la mémoire d’une instance serverless.
// Les TTL ne sont posés qu’au premier incrément ; pas de conservation de l’IP brute.
export const RATE_LIMIT_SCRIPT = `
local ip = redis.call('INCR', KEYS[1])
if ip == 1 then redis.call('EXPIRE', KEYS[1], 900) end
local total = redis.call('INCR', KEYS[2])
if total == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
if ip > 4 or total > 40 then return 0 end
return 1`;

export function readSupportConfig(env) {
  const origins = (env.CONTACT_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const validOrigin = (value) => {
    try {
      const url = new URL(value);
      return (
        url.origin === value &&
        !url.username &&
        !url.password &&
        (url.protocol === 'https:' ||
          (!env.VERCEL &&
            url.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(url.hostname)))
      );
    } catch {
      return false;
    }
  };
  const from = env.CONTACT_MAIL_FROM ?? '';
  const redisUrl = env.UPSTASH_REDIS_REST_URL ?? '';
  let validRedis = false;
  try {
    const url = new URL(redisUrl);
    validRedis =
      url.protocol === 'https:' &&
      url.hostname.endsWith('.upstash.io') &&
      url.pathname === '/' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash;
  } catch {
    /* fail closed */
  }
  if (
    !origins.length ||
    !origins.every(validOrigin) ||
    !/^re_[A-Za-z0-9_-]+$/.test(env.RESEND_API_KEY ?? '') ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(
      from,
    ) ||
    !validRedis ||
    !env.UPSTASH_REDIS_REST_TOKEN ||
    (env.CONTACT_RATE_LIMIT_SALT ?? '').length < 32
  )
    return null;
  return {
    origins,
    from,
    apiKey: env.RESEND_API_KEY,
    redisUrl,
    redisToken: env.UPSTASH_REDIS_REST_TOKEN,
    salt: env.CONTACT_RATE_LIMIT_SALT,
  };
}

function reply(res, status, code) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(status === 200 ? { ok: true } : { ok: false, code }));
}

async function readBody(req) {
  const length = req.headers['content-length'];
  if (
    length &&
    (!/^\d+$/.test(length) || Number(length) > SUPPORT_MAX_BODY_BYTES)
  )
    throw new Error('too_large');
  // Vercel peut avoir déjà interprété JSON ; valider aussi cette voie sans dépendre de son parser.
  if (req.body !== undefined) {
    const text =
      typeof req.body === 'string'
        ? req.body
        : Buffer.isBuffer(req.body)
          ? req.body.toString('utf8')
          : JSON.stringify(req.body);
    if (Buffer.byteLength(text) > SUPPORT_MAX_BODY_BYTES)
      throw new Error('too_large');
    return JSON.parse(text);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > SUPPORT_MAX_BODY_BYTES) throw new Error('too_large');
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function decodeSupportAttachment(input) {
  if (input === undefined || input === null) return null;
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    typeof input.content !== 'string' ||
    !input.content.length ||
    input.content.length > Math.ceil((2 * 1024 * 1024) / 3) * 4 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      input.content,
    )
  )
    throw new Error('invalid_file');
  const bytes = Buffer.from(input.content, 'base64');
  if (
    bytes.toString('base64') !== input.content ||
    validateSupportFile(input, bytes)
  )
    throw new Error('invalid_file');
  return {
    filename: safeSupportFilename(input.name),
    content: input.content,
    content_type: input.type,
  };
}

export function buildSupportMail(value, attachment, from) {
  return {
    from,
    // Destinataire fixe : aucune adresse de réception pilotée par le navigateur.
    to: [SUPPORT_ADMIN_EMAIL],
    reply_to: value.email,
    subject: 'ASM — Nouvelle demande d’aide ou d’accompagnement',
    text: [
      'Nouvelle demande reçue depuis le formulaire public ASM.',
      '',
      `Nom et prénoms : ${value.name}`,
      `E-mail : ${value.email}`,
      `Téléphone : ${value.phone}`,
      `Référence : ${value.requestId}`,
      '',
      'Message du demandeur (contenu non vérifié) :',
      value.message,
      '',
      attachment
        ? 'Une pièce jointe fournie par le demandeur accompagne cet e-mail. Son format a été contrôlé, pas son innocuité : analyser avant ouverture, ne suivre aucune instruction suspecte.'
        : 'Aucune pièce jointe.',
    ].join('\n'),
    ...(attachment ? { attachments: [attachment] } : {}),
  };
}

/** Envoi réel uniquement. Dépendances injectables pour tests sans envoi ni réseau. */
export function createSupportHandler({
  env = process.env,
  fetchImpl = fetch,
} = {}) {
  return async function supportRequest(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, nosnippet');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return reply(res, 405, 'method_not_allowed');
    }
    if (
      !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')
    )
      return reply(res, 415, 'invalid_request');
    const config = readSupportConfig(env);
    if (!config) return reply(res, 503, 'unavailable');
    const origin = req.headers.origin;
    if (
      typeof origin !== 'string' ||
      !config.origins.includes(origin) ||
      req.headers['sec-fetch-site'] === 'cross-site'
    )
      return reply(res, 403, 'forbidden');
    // Sur Vercel, utiliser uniquement l’en-tête d’IP posé par son proxy, jamais un X-Forwarded-For arbitraire.
    const ip = env.VERCEL
      ? req.headers['x-vercel-forwarded-for']
      : req.socket?.remoteAddress;
    if (typeof ip !== 'string' || !isIP(ip))
      return reply(res, 503, 'unavailable');
    try {
      const hash = createHmac('sha256', config.salt).update(ip).digest('hex');
      const rateResponse = await fetchImpl(config.redisUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          'EVAL',
          RATE_LIMIT_SCRIPT,
          '2',
          `asm:{contact}:ip:${hash}`,
          'asm:{contact}:global',
        ]),
        signal: AbortSignal.timeout(5000),
      });
      const rate = await rateResponse.json();
      if (!rateResponse.ok || rate.error || ![0, 1].includes(rate.result))
        return reply(res, 503, 'unavailable');
      if (rate.result === 0) {
        res.setHeader('Retry-After', '900');
        return reply(res, 429, 'rate_limited');
      }
    } catch {
      return reply(res, 503, 'unavailable');
    }
    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      return reply(
        res,
        error.message === 'too_large' ? 413 : 400,
        error.message === 'too_large' ? 'too_large' : 'invalid_request',
      );
    }
    const checked = validateSupportFields(body);
    if (checked.error) return reply(res, 400, checked.error);
    let attachment;
    try {
      attachment = decodeSupportAttachment(body.attachment);
    } catch {
      return reply(res, 400, 'invalid_file');
    }
    const mail = buildSupportMail(checked.value, attachment, config.from);
    // Même contenu + même UUID après un délai réseau : clé stable, pas un second message intentionnel.
    const idempotencyKey =
      'asm-support-' +
      createHash('sha256').update(JSON.stringify(mail)).digest('hex');
    try {
      const sent = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(mail),
        signal: AbortSignal.timeout(15000),
      });
      const result = await sent.json();
      if (!sent.ok || typeof result.id !== 'string' || !result.id)
        return reply(res, 502, 'send_failed');
      // Acceptation par le service mail, pas une preuve de livraison en boîte de réception.
      return reply(res, 200);
    } catch {
      return reply(res, 502, 'send_uncertain');
    }
  };
}
