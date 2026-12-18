import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  SUPPORT_MAX_FILE_BYTES,
  SUPPORT_MAX_BODY_BYTES,
  SUPPORT_ADMIN_EMAIL,
  validateSupportFields,
  validateSupportFile,
  safeSupportFilename,
} from '../src/lib/supportRequest.mjs';
import {
  readSupportConfig,
  decodeSupportAttachment,
  buildSupportMail,
  createSupportHandler,
  RATE_LIMIT_SCRIPT,
} from '../server/support-request.mjs';

const fields = {
  name: 'Jeanne Exemple',
  email: 'jeanne@example.org',
  phone: '+33 7 48 26 54 49',
  message: 'Je souhaite être accompagnée pour structurer mon projet solidaire.',
  website: '',
  requestId: '2eb270a6-f9e5-4f78-9fd9-571c153aa763',
};
// Valeurs exclusivement fictives utilisées par des mocks. Aucun envoi externe dans cette suite.
const env = {
  CONTACT_ALLOWED_ORIGINS: 'https://asm.example',
  RESEND_API_KEY: 're_test_only',
  CONTACT_MAIL_FROM: 'site@asm.example',
  UPSTASH_REDIS_REST_URL: 'https://test-only.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'test-only',
  CONTACT_RATE_LIMIT_SALT: 'test-only-salt-for-unit-tests-123456789',
};
const pdf = Buffer.from('%PDF-1.4\nTest fictif, non destiné à être ouvert.');
const attachment = {
  name: 'Présentation été.pdf',
  type: 'application/pdf',
  size: pdf.length,
  content: pdf.toString('base64'),
};
const okResponse = (data) => ({ ok: true, json: async () => data });

async function run({
  body = fields,
  raw,
  chunks,
  headers = {},
  method = 'POST',
  config = env,
  fetchImpl,
  ip = '203.0.113.17',
  parsed = false,
} = {}) {
  const calls = [];
  const req = Readable.from(chunks ?? [raw ?? JSON.stringify(body)]);
  req.method = method;
  req.headers = {
    origin: 'https://asm.example',
    'content-type': 'application/json',
    ...headers,
  };
  req.socket = { remoteAddress: ip };
  if (parsed) req.body = body;
  const res = {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(value) {
      this.body = JSON.parse(value);
    },
  };
  const fetchMock = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    if (fetchImpl) return fetchImpl(url, options, calls.length);
    return okResponse(
      url === 'https://api.resend.com/emails'
        ? { id: 'test-message-id' }
        : { result: 1 },
    );
  };
  await createSupportHandler({ env: config, fetchImpl: fetchMock })(req, res);
  return { ...res, calls };
}

test('demande : validation coordonnées/texte, sans compte et sans données supplémentaires requises', () => {
  assert.deepEqual(validateSupportFields(fields).value, fields);
  assert.equal(
    validateSupportFields({ ...fields, name: ' Élodie Exemple ' }).value.name,
    'Élodie Exemple',
  );
  for (const [key, value, error] of [
    ['name', ' ', 'invalid_name'],
    ['name', 'x'.repeat(121), 'invalid_name'],
    ['name', 'A\r\nB', 'invalid_name'],
    ['email', 'bad', 'invalid_email'],
    ['email', 'a@example.org\r\nBcc:x@example.org', 'invalid_email'],
    ['phone', '12', 'invalid_phone'],
    ['phone', '1234567890123456', 'invalid_phone'],
    ['phone', '+33<script>', 'invalid_phone'],
    ['message', 'court', 'invalid_message'],
    ['message', 'x'.repeat(5001), 'invalid_message'],
    ['website', 'https://spam.example', 'invalid_request'],
    ['requestId', 'invalid', 'invalid_request'],
  ])
    assert.equal(
      validateSupportFields({ ...fields, [key]: value }).error,
      error,
    );
  for (const invalid of [null, [], 'texte', { ...fields, message: {} }])
    assert.equal(validateSupportFields(invalid).error, 'invalid_request');
});

test('pièce jointe facultative : taille, extension, MIME, signature et nom sécurisé', () => {
  assert.equal(validateSupportFile(attachment, pdf), '');
  assert.equal(decodeSupportAttachment(undefined), null);
  assert.equal(decodeSupportAttachment(null), null);
  assert.equal(
    decodeSupportAttachment(attachment).filename,
    'Presentation-ete.pdf',
  );
  assert.equal(safeSupportFilename('a.html.jpg'), 'a-html.jpg');
  for (const bad of [
    { ...attachment, name: '../piece.pdf' },
    { ...attachment, name: 'piece.exe' },
    { ...attachment, type: 'image/png' },
    { ...attachment, size: 0 },
    { ...attachment, size: SUPPORT_MAX_FILE_BYTES + 1 },
  ])
    assert.equal(validateSupportFile(bad), 'invalid_file');
  assert.equal(
    validateSupportFile(attachment, Buffer.from('<html>faux PDF</html>')),
    'invalid_file',
  );
  for (const input of [
    { ...attachment, content: '%%%' },
    { ...attachment, content: pdf.toString('base64').replace(/=$/, '') },
    { ...attachment, size: pdf.length + 1 },
    {
      ...attachment,
      content: Buffer.from('<script>malveillant</script>').toString('base64'),
    },
  ]) {
    // Un base64 dont la longueur n’exige pas de padding reste valide ; le test utilise un PDF à padding.
    if (input.content === attachment.content && input.size === attachment.size)
      continue;
    assert.throws(() => decodeSupportAttachment(input));
  }
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  assert.equal(
    validateSupportFile(
      { name: 'image.png', type: 'image/png', size: png.length },
      png,
    ),
    '',
  );
  const jpg = Buffer.from([255, 216, 255, 224, 1, 2, 3]);
  assert.equal(
    validateSupportFile(
      { name: 'image.jpeg', type: 'image/jpeg', size: jpg.length },
      jpg,
    ),
    '',
  );
});

test('configuration serveur : secrets obligatoires, origine exacte, aucun wildcard ou expéditeur injecté', () => {
  assert.ok(readSupportConfig(env));
  for (const key of Object.keys(env))
    assert.equal(readSupportConfig({ ...env, [key]: '' }), null, key);
  for (const origin of [
    '*',
    'https://asm.example/',
    'https://asm.example/path',
    'https://asm.example?x=1',
    'null',
    'http://public.example',
  ])
    assert.equal(
      readSupportConfig({ ...env, CONTACT_ALLOWED_ORIGINS: origin }),
      null,
    );
  assert.equal(
    readSupportConfig({
      ...env,
      CONTACT_MAIL_FROM: 'site@asm.example\r\nBcc:evil@example.org',
    }),
    null,
  );
  assert.equal(
    readSupportConfig({
      ...env,
      UPSTASH_REDIS_REST_URL: 'https://redis.evil.example',
    }),
    null,
  );
  assert.ok(
    readSupportConfig({
      ...env,
      CONTACT_ALLOWED_ORIGINS: 'http://localhost:5173',
    }),
  );
  assert.equal(
    readSupportConfig({
      ...env,
      VERCEL: '1',
      CONTACT_ALLOWED_ORIGINS: 'http://localhost:5173',
    }),
    null,
  );
});

test('envoi réel via adaptateur mock : destinataire fixe, reply-to, message texte et pièce jointe réellement transmise', async () => {
  const result = await run({
    body: {
      ...fields,
      attachment,
      to: 'intrus@example.org',
      from: 'intrus@example.org',
      subject: 'sujet injecté',
    },
  });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(result.headers['Cache-Control'], 'no-store');
  assert.match(result.headers['X-Robots-Tag'], /noindex/);
  assert.equal(result.calls.length, 2);
  const mail = result.calls[1].body;
  assert.deepEqual(mail.to, [SUPPORT_ADMIN_EMAIL]);
  assert.equal(mail.from, env.CONTACT_MAIL_FROM);
  assert.equal(mail.reply_to, fields.email);
  assert.match(mail.text, /Jeanne Exemple/);
  assert.ok(mail.text.includes(fields.message));
  assert.ok(mail.text.includes(fields.phone));
  assert.equal(mail.attachments[0].content, attachment.content);
  assert.equal(mail.attachments[0].filename, 'Presentation-ete.pdf');
  assert.equal(mail.html, undefined);
  assert.equal(
    mail.subject,
    'ASM — Nouvelle demande d’aide ou d’accompagnement',
  );
  assert.equal(JSON.stringify(result.body).includes(fields.email), false);
  assert.match(
    result.calls[1].options.headers['Idempotency-Key'],
    /^asm-support-[a-f0-9]{64}$/,
  );
  const noFile = await run({ parsed: true });
  assert.equal(noFile.statusCode, 200);
  assert.equal(noFile.calls[1].body.attachments, undefined);
});

test('méthode, origine et type invalides : rejet avant tout envoi ou appel Redis', async () => {
  for (const [options, status] of [
    [{ method: 'GET' }, 405],
    [{ method: 'OPTIONS' }, 405],
    [{ headers: { origin: 'https://evil.example' } }, 403],
    [{ headers: { origin: 'https://asm.example.evil.example' } }, 403],
    [{ headers: { origin: undefined } }, 403],
    [{ headers: { 'sec-fetch-site': 'cross-site' } }, 403],
    [{ headers: { 'content-type': 'text/plain' } }, 415],
    [{ config: {} }, 503],
    [{ ip: '' }, 503],
  ]) {
    const result = await run(options);
    assert.equal(result.statusCode, status);
    assert.equal(result.calls.length, 0);
    assert.equal(result.body.ok, false);
  }
});

test('Vercel : IP de plateforme obligatoire, X-Forwarded-For utilisateur ignoré', async () => {
  const config = { ...env, VERCEL: '1' };
  const missing = await run({
    config,
    headers: { 'x-forwarded-for': '203.0.113.18' },
  });
  assert.equal(missing.statusCode, 503);
  const allowed = await run({
    config,
    headers: {
      'x-vercel-forwarded-for': '2001:db8::17',
      'x-forwarded-for': 'faux',
    },
  });
  assert.equal(allowed.statusCode, 200);
  const command = allowed.calls[0].body;
  assert.equal(command[0], 'EVAL');
  assert.equal(command[1], RATE_LIMIT_SCRIPT);
  assert.match(command[3], /^asm:\{contact\}:ip:[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(command).includes('2001:db8'), false);
});

test('anti-abus distribué : quota refusé et Redis indisponible bloquent tout e-mail', async () => {
  for (const [implementation, status, code] of [
    [async () => okResponse({ result: 0 }), 429, 'rate_limited'],
    [async () => okResponse({ error: 'redis failed' }), 503, 'unavailable'],
    [
      async () => {
        throw new Error('network');
      },
      503,
      'unavailable',
    ],
    [
      async () => ({ ok: false, json: async () => ({ result: 1 }) }),
      503,
      'unavailable',
    ],
  ]) {
    const result = await run({ fetchImpl: implementation });
    assert.equal(result.statusCode, status);
    assert.equal(result.body.code, code);
    assert.equal(result.calls.length, 1);
    if (status === 429) assert.equal(result.headers['Retry-After'], '900');
  }
  assert.match(RATE_LIMIT_SCRIPT, /ip > 4 or total > 40/);
  assert.match(RATE_LIMIT_SCRIPT, /EXPIRE.*900/);
  assert.match(RATE_LIMIT_SCRIPT, /EXPIRE.*3600/);
});

test('corps JSON borné même sans Content-Length et validation serveur avant envoi', async () => {
  for (const options of [
    { headers: { 'content-length': String(SUPPORT_MAX_BODY_BYTES + 1) } },
    { chunks: ['a'.repeat(SUPPORT_MAX_BODY_BYTES), 'b'] },
    {
      parsed: true,
      body: { ...fields, message: 'a'.repeat(SUPPORT_MAX_BODY_BYTES) },
    },
  ]) {
    const result = await run(options);
    assert.equal(result.statusCode, 413);
    assert.equal(result.body.code, 'too_large');
    assert.equal(result.calls.length, 1);
  }
  for (const options of [
    { raw: '{bad JSON' },
    { body: { ...fields, message: '' } },
    { body: { ...fields, website: 'bot' } },
    { body: { ...fields, attachment: { ...attachment, type: 'text/html' } } },
  ]) {
    const result = await run(options);
    assert.equal(result.statusCode, 400);
    assert.equal(result.calls.length, 1);
  }
});

test('pas de faux succès : refus ou panne du service mail, sans fuite de diagnostic fournisseur', async () => {
  for (const [implementation, code] of [
    [
      async () => ({
        ok: false,
        json: async () => ({ message: 'clé secrète ou erreur privée' }),
      }),
      'send_failed',
    ],
    [async () => okResponse({}), 'send_failed'],
    [
      async () => {
        throw new Error('timeout');
      },
      'send_uncertain',
    ],
  ]) {
    const result = await run({
      fetchImpl: async (url, options, count) =>
        count === 1 ? okResponse({ result: 1 }) : implementation(url, options),
    });
    assert.equal(result.statusCode, 502);
    assert.equal(result.body.ok, false);
    assert.equal(result.body.code, code);
    assert.equal(JSON.stringify(result.body).includes('secrète'), false);
  }
});

test('réessai identique : clé stable ; changement de message, fichier ou référence : clé différente', async () => {
  const first = await run();
  const second = await run();
  const key = (result) => result.calls[1].options.headers['Idempotency-Key'];
  assert.equal(key(first), key(second));
  for (const body of [
    { ...fields, message: fields.message + ' Autre information.' },
    { ...fields, attachment },
    { ...fields, requestId: '2eb270a6-f9e5-4f78-9fd9-571c153aa764' },
  ])
    assert.notEqual(key(first), key(await run({ body })));
  const mail = buildSupportMail(
    { ...fields, message: '<script>alert(1)</script>' },
    null,
    env.CONTACT_MAIL_FROM,
  );
  assert.equal(mail.html, undefined);
  assert.ok(mail.text.includes('<script>'));
});

test('intégration UI : carte ciblée, bouton modal, envoi relatif et aucune boîte locale simulée', async () => {
  const cta = await readFile(
    new URL('../src/components/giniya/CTA.tsx', import.meta.url),
    'utf8',
  );
  const modal = await readFile(
    new URL('../src/components/SupportRequestModal.tsx', import.meta.url),
    'utf8',
  );
  const copy = await readFile(
    new URL('../src/i18n/translations.ts', import.meta.url),
    'utf8',
  );
  assert.ok(cta.includes('cta-support-request'));
  assert.ok(cta.includes('SupportRequestModal'));
  assert.ok(cta.includes("index === 0 ? 'button' : 'a'"));
  assert.ok(copy.includes('Déposer une demande'));
  assert.ok(copy.includes('accompagnement structurel.'));
  assert.ok(modal.includes("fetch('/api/support-request'"));
  assert.ok(modal.includes('showModal()'));
  assert.ok(modal.includes('aria-labelledby'));
  assert.equal(
    /localStorage|console\.log|sendAccountConfirmationEmail|asm-mail-outbox/.test(
      modal,
    ),
    false,
  );
  assert.equal(modal.includes('response.ok'), true);
});
