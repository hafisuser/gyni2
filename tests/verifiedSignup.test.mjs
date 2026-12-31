import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const sql = await readFile(new URL('../supabase/migrations/20270101120000_verified_signup.sql', import.meta.url),'utf8');
const admin='11111111-1111-4111-8111-111111111111';
const direct='22222222-2222-4222-8222-222222222222';
const donor='33333333-3333-4333-8333-333333333333';
const project='44444444-4444-4444-8444-444444444444';
const evil='55555555-5555-4555-8555-555555555555';

test('inscription vérifiée : approbation admin, attribution limitée et hook bloquant', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE supabase_auth_admin;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb $$;
      CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(auth.jwt()->>'role'='admin',false) $$;
      CREATE TABLE auth.users(id uuid PRIMARY KEY,email text UNIQUE,email_confirmed_at timestamptz,raw_user_meta_data jsonb,raw_app_meta_data jsonb,updated_at timestamptz,is_anonymous boolean DEFAULT false);
      CREATE TABLE public.account_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,full_name text,email text,requested_space text,consent_version text,consented_at timestamptz,idempotency_key uuid,status text DEFAULT 'pending',reviewed_by uuid,reviewed_at timestamptz,updated_at timestamptz,password_hash text);
      CREATE FUNCTION public.submit_account_request(text,text,text,text,text,uuid,text) RETURNS uuid LANGUAGE sql AS $$SELECT NULL::uuid$$;
      INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data) VALUES ('${admin}','admin@example.org',now(),'{"role":"admin"}');`);
    await db.exec(sql);
    await db.exec('SET ROLE anon');
    await assert.rejects(() => db.query("select public.submit_account_request('a','a@b.c','participant',null,'v',gen_random_uuid(),'password')"),/permission denied/);
    await assert.rejects(() => db.query("select public.asm_access_token_hook('{}'::jsonb)"),/permission denied/);
    await db.exec('RESET ROLE');
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[direct,'direct@example.org',JSON.stringify({name:'Direct',asm_signup_source:'direct',asm_signup_space:'commercial'})]);
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[donor,'donor@example.org',JSON.stringify({name:'Donateur',asm_signup_source:'donation',asm_signup_space:'commercial'})]);
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[project,'project@example.org',JSON.stringify({name:'Candidat',asm_signup_source:'project',asm_signup_space:'admin'})]);
    await assert.rejects(()=>db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[evil,'evil@example.org',JSON.stringify({name:'Attaque',asm_signup_source:'direct',asm_signup_space:'admin'})]),/invalides/);
    const request=(await db.query('select id,status from public.account_requests where user_id=$1',[direct])).rows[0];
    assert.equal(request.status,'pending');
    const event=id=>JSON.stringify({user_id:id,claims:{role:'authenticated'}});
    const hook=async id=>(await db.query('select public.asm_access_token_hook($1::jsonb) as result',[event(id)])).rows[0].result;
    assert.ok((await hook(direct)).error); assert.ok((await hook(donor)).error);
    await db.exec(`SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"role":"admin"}',false)`);
    await assert.rejects(()=>db.query("select public.decide_account_request($1,'approved')",[request.id]), /non confirmée/);
    await db.exec(`update auth.users set email_confirmed_at=now() where id in ('${direct}','${donor}','${project}')`);
    assert.ok((await hook(direct)).error); assert.equal((await hook(donor)).claims.role,'authenticated');
    assert.equal((await db.query('select raw_app_meta_data->>\'space\' as space from auth.users where id=$1',[donor])).rows[0].space,'donateur');
    assert.equal((await db.query('select raw_app_meta_data->>\'space\' as space from auth.users where id=$1',[project])).rows[0].space,'participant');
    await db.exec(`SET ROLE authenticated; SELECT set_config('request.uid','${donor}',false), set_config('request.jwt','{"role":"member"}',false)`);
    await assert.rejects(()=>db.query("select public.decide_account_request($1,'approved')",[request.id]),/Administrateur/);
    await db.exec(`SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"role":"admin"}',false)`);
    assert.equal((await db.query("select public.decide_account_request($1,'approved') as result",[request.id])).rows[0].result,'approved');
    await db.exec('RESET ROLE');
    assert.equal((await hook(direct)).claims.role,'authenticated');
    assert.equal((await db.query('select raw_app_meta_data->>\'space\' as space from auth.users where id=$1',[direct])).rows[0].space,'commercial');
  } finally { await db.close(); }
});
