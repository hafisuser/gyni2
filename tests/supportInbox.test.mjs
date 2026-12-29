import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createSupportInboxHandler } from '../server/support-inbox.mjs';

const migration = await readFile(new URL('../supabase/migrations/20261220120000_support_inbox.sql', import.meta.url), 'utf8');
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const admin = '11111111-1111-4111-8111-111111111111';
const member = '22222222-2222-4222-8222-222222222222';

test('base : réception privée, idempotence, limitation, suivi et pièce jointe réservés admin', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb $$;
      GRANT USAGE ON SCHEMA auth TO authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated;
      CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false) $$;`);
    await db.exec(migration);
    await db.exec('SET ROLE service_role');
    const args = [id, 'Nom complet', 'test@example.org', '+33123456789', 'Une demande suffisamment longue.', 'piece.pdf', 'application/pdf', 'JVBERi0=', 'a'.repeat(64)];
    await db.query('select public.submit_support_inbox($1,$2,$3,$4,$5,$6,$7,$8,$9)', args);
    await db.query('select public.submit_support_inbox($1,$2,$3,$4,$5,$6,$7,$8,$9)', args);
    await assert.rejects(() => db.query('select public.submit_support_inbox($1,$2,$3,$4,$5,$6,$7,$8,$9)', [...args.slice(0,4), 'Autre demande différente', ...args.slice(5)]), /id_conflict/);
    await db.exec('RESET ROLE; SET ROLE anon');
    await assert.rejects(() => db.query('select * from public.support_requests'));
    await assert.rejects(() => db.query('select public.get_support_request_file($1)', [id]));
    await db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('request.uid','${member}',false), set_config('request.jwt','{"app_metadata":{"space":"participant"}}',false)`);
    assert.equal((await db.query('select * from public.support_requests')).rows.length, 0);
    await assert.rejects(() => db.query('select public.get_support_request_file($1)', [id]), /admin_required/);
    await assert.rejects(() => db.query("select public.set_support_request_status($1,'done')", [id]), /admin_required/);
    await db.exec(`SELECT set_config('request.uid','${admin}',false), set_config('request.jwt','{"app_metadata":{"role":"admin"}}',false)`);
    assert.equal((await db.query('select * from public.support_requests')).rows.length, 1);
    assert.equal((await db.query('select public.get_support_request_file($1) as f', [id])).rows[0].f.name, 'piece.pdf');
    await db.query("select public.set_support_request_status($1,'done')", [id]);
    assert.equal((await db.query('select status from public.support_requests')).rows[0].status, 'done');
    await assert.rejects(() => db.query('select * from public.support_request_files'));
    await db.exec('RESET ROLE; SET ROLE service_role');
    for (let n=1; n<=3; n++) await db.query('select public.submit_support_inbox($1,$2,$3,$4,$5,$6,$7,$8,$9)', [`bbbbbbb${n}-bbbb-4bbb-8bbb-bbbbbbbbbbbb`, ...args.slice(1)]);
    await assert.rejects(() => db.query('select public.submit_support_inbox($1,$2,$3,$4,$5,$6,$7,$8,$9)', ['bbbbbbb4-bbbb-4bbb-8bbb-bbbbbbbbbbbb', ...args.slice(1)]), /rate_limited/);
  } finally { await db.close(); }
});

const env = { VERCEL:'1', CONTACT_ALLOWED_ORIGINS:'https://example.org', CONTACT_RATE_LIMIT_SALT:'x'.repeat(32), SUPPORT_DATABASE_URL:'https://example.supabase.co', SUPPORT_DATABASE_SECRET_KEY:'secret_server_test' };
const valid = { name:'Nom complet', email:'test@example.org', phone:'+33123456789', message:'Une demande suffisamment longue.', website:'', requestId:id };
async function invoke(handler, body = valid, headers = {}) {
  const req = { method:'POST', headers: { 'content-type':'application/json', origin:'https://example.org', 'x-vercel-forwarded-for':'192.0.2.1', ...headers }, body };
  const res = { headers:{}, setHeader(k,v) { this.headers[k]=v; }, end(text) { this.payload=JSON.parse(text); } };
  await handler(req,res); return res;
}
test('API : aucune dépendance Resend, pas de faux succès, origine et quota contrôlés', async () => {
  let calls = 0; let params;
  const handler = createSupportInboxHandler({ env, clientFactory: () => ({ rpc: async (_name, p) => { calls++; params=p; return {error:null}; } }) });
  assert.equal((await invoke(handler)).statusCode, 200);
  assert.equal(calls,1); assert.equal(params.p_id,id); assert.match(params.p_ip_hash,/^[a-f0-9]{64}$/); assert.notEqual(params.p_ip_hash,'192.0.2.1');
  assert.equal((await invoke(handler,valid,{origin:'https://evil.example'})).statusCode,403);
  assert.equal((await invoke(handler,{...valid,website:'spam'})).statusCode,400);
  assert.equal(calls,1);
  const bad = createSupportInboxHandler({ env, clientFactory: () => ({ rpc: async () => ({ error:{message:'rate_limited'} }) }) });
  assert.equal((await invoke(bad)).statusCode,429);
  const failed = createSupportInboxHandler({ env, clientFactory: () => ({ rpc: async () => ({ error:{message:'database down'} }) }) });
  assert.equal((await invoke(failed)).statusCode,503);
  assert.equal((await invoke(createSupportInboxHandler({env:{}}))).statusCode,503);
});

test('diagnostic serveur borné : catégories seulement, sans secrets ni données de formulaire', async () => {
  const logs = [];
  const logger = { error: message => logs.push(message) };
  await invoke(createSupportInboxHandler({ env: {}, logger }));
  await invoke(createSupportInboxHandler({ env, logger }), valid, { 'x-vercel-forwarded-for': '' });
  await invoke(createSupportInboxHandler({ env, logger, clientFactory: () => ({ rpc: async () => ({ error: { code: 'PGRST202', message: 'secret et données privées' } }) }) }));
  await invoke(createSupportInboxHandler({ env, logger, clientFactory: () => { throw new Error('secret et données privées'); } }));
  assert.deepEqual(logs, ['[support-inbox] configuration_invalide', '[support-inbox] ip_plateforme_absente_ou_invalide', '[support-inbox] base_PGRST202', '[support-inbox] connexion_ou_exception']);
});
