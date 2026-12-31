import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import ts from 'typescript';

const migration = await readFile(new URL('../supabase/migrations/20270102120000_shared_payment_methods.sql',import.meta.url),'utf8');
const admin='11111111-1111-4111-8111-111111111111';
const member='22222222-2222-4222-8222-222222222222';
const basic = { bank: {enabled:false,bankName:'',accountHolder:'',iban:'',bic:'',instructions:''}, cryptos:[],transfers:[] };

test('configuration partagée : validation, publication filtrée, droits et conflit de révision', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid PRIMARY KEY, email_confirmed_at timestamptz, is_anonymous boolean DEFAULT false, raw_app_meta_data jsonb);
      INSERT INTO auth.users VALUES ('${admin}',now(),false,'{"role":"admin"}'),('${member}',now(),false,'{"role":"member"}');
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb $$;
      CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(auth.jwt()->>'role'='admin',false) $$;
      GRANT USAGE ON SCHEMA auth TO anon,authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon,authenticated;`);
    await db.exec(migration);
    const get = async () => (await db.query('select public.get_payment_settings() as data')).rows[0].data;
    await db.exec('SET ROLE anon');
    assert.deepEqual((await get()).config,basic);
    await assert.rejects(() => db.query('select * from public.asm_payment_settings'),/permission denied/);
    await assert.rejects(() => db.query('select public.save_payment_settings($1::jsonb,0)',[JSON.stringify(basic)]),/permission denied/);
    await db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('request.uid','${member}',false),set_config('request.jwt','{"role":"member"}',false)`);
    await assert.rejects(() => db.query('select public.save_payment_settings($1::jsonb,0)',[JSON.stringify(basic)]),/admin_required/);
    await db.exec(`SELECT set_config('request.jwt','{"role":"admin"}',false)`);
    await assert.rejects(() => db.query('select public.save_payment_settings($1::jsonb,0)',[JSON.stringify(basic)]),/admin_required/);
    await db.exec(`SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"role":"admin"}',false)`);
    const invalid={...basic,bank:{...basic.bank,enabled:true,bankName:'Test',accountHolder:'Association',iban:'GB82 WEST 1234 5698 7654 33'}};
    await assert.rejects(() => db.query('select public.save_payment_settings($1::jsonb,0)',[JSON.stringify(invalid)]),/invalid_bank/);
    const config={bank:{enabled:true,bankName:'Banque',accountHolder:'Association',iban:'GB82 WEST 1234 5698 7654 32',bic:'DEUTDEFF',instructions:'Virement'},cryptos:[{id:'c1',enabled:true,name:'Bitcoin',symbol:'BTC',network:'Bitcoin',address:'public-address'},{id:'c2',enabled:false,name:'Brouillon secret',symbol:'',network:'',address:''}],transfers:[{id:'t1',enabled:true,provider:'Service',recipient:'Association',instructions:'Indiquer la campagne'},{id:'t2',enabled:false,provider:'Brouillon',recipient:'',instructions:''}]};
    assert.equal(Number((await db.query('select public.save_payment_settings($1::jsonb,0) as r',[JSON.stringify(config)])).rows[0].r),1);
    assert.equal((await get()).config.cryptos.length,2);
    await assert.rejects(() => db.query('select public.save_payment_settings($1::jsonb,0)',[JSON.stringify(config)]),/revision_conflict/);
    await db.exec("RESET ROLE; SELECT set_config('request.uid','',false),set_config('request.jwt','{}',false); SET ROLE anon");
    const visible=(await get()).config; assert.equal(visible.bank.iban,config.bank.iban); assert.equal(visible.cryptos.length,1); assert.equal(visible.transfers.length,1); assert.equal(JSON.stringify(visible).includes('Brouillon'),false);
    await db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"role":"admin"}',false)`);
    const disabled={...config,bank:{...config.bank,enabled:false}};
    await db.query('select public.save_payment_settings($1::jsonb,1)',[JSON.stringify(disabled)]);
    await db.exec("RESET ROLE; SELECT set_config('request.uid','',false),set_config('request.jwt','{}',false); SET ROLE anon");
    assert.equal((await get()).config.bank.iban,'');
  } finally { await db.close(); }
});

test('validation IBAN et absence de coordonnées fictives dans la configuration partagée', async () => {
  const source=await readFile(new URL('../src/lib/paymentMethods.ts',import.meta.url),'utf8');
  const stripped=source.replace("import { CONTENT_MODE, getBackendClient } from './backend';",'const CONTENT_MODE = "local"; const getBackendClient = () => { throw new Error("not used"); };');
  const js=ts.transpileModule(stripped,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
  const {validIban,emptyPaymentMethods,paymentConfigError}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  assert.equal(validIban('GB82 WEST 1234 5698 7654 32'),true);
  assert.equal(validIban('GB82 WEST 1234 5698 7654 33'),false);
  assert.equal(emptyPaymentMethods().bank.enabled,false);
  assert.equal(emptyPaymentMethods().bank.iban,'');
  assert.equal(paymentConfigError({...emptyPaymentMethods(),bank:{...emptyPaymentMethods().bank,enabled:true}}) !== null,true);
});
