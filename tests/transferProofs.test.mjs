import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const sql=await readFile(new URL('../supabase/migrations/20270103120000_transfer_proofs.sql',import.meta.url),'utf8');
const admin='11111111-1111-4111-8111-111111111111',member='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333',id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const args=[id,7,20,'virement','Virement bancaire','preuve.pdf','application/pdf',Buffer.from('%PDF-test').toString('base64')];
test('preuves : atomiques, privées, idempotentes et confirmation par admin seulement',async()=>{
 const db=new PGlite();
 try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,is_anonymous boolean DEFAULT false,raw_app_meta_data jsonb);
    INSERT INTO auth.users VALUES ('${admin}','admin@example.org',now(),false,'{"role":"admin"}'),('${member}','person@example.org',now(),false,'{"role":"member"}'),('${other}','other@example.org',now(),false,'{"role":"member"}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.uid',true),'')::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb$$;
    CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$SELECT coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false)$$;
    GRANT USAGE ON SCHEMA auth TO authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated;
    CREATE TABLE public.cms_campaigns(id bigint PRIMARY KEY,content jsonb);
    INSERT INTO public.cms_campaigns VALUES(7,'{"name":{"fr":"Projet"}}');
    CREATE TABLE public.donor_donations(id uuid PRIMARY KEY,user_id uuid,email text,campaign_id bigint,campaign_name text,amount numeric,frequency text,method text CONSTRAINT donor_donations_method_check CHECK(method IN ('virement','card','crypto')),status text,provider_reference text UNIQUE,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
    CREATE TABLE public.donor_transfer_confirmations(donation_id uuid PRIMARY KEY,confirmed_by uuid,confirmed_at timestamptz DEFAULT now());`);
  await db.exec(sql);
  await db.exec('SET ROLE anon');
  await assert.rejects(()=>db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)',args),/permission denied/);
  await db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('request.uid','${member}',false),set_config('request.jwt','{"app_metadata":{"space":"participant"}}',false)`);
  assert.equal((await db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8) as id',args)).rows[0].id,id);
  await db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)',args);
  for (const [method, proofId] of [['crypto','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'],['fast_transfer','cccccccc-cccc-4ccc-8ccc-cccccccccccc']]) {
    await db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)',[proofId,7,20,method,'Service déclaré','preuve.png','image/png',Buffer.from('89504e470d0a1a0a','hex').toString('base64')]);
  }
  await assert.rejects(()=>db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)', ['dddddddd-dddd-4ddd-8ddd-dddddddddddd',7,20,'crypto','Test','preuve.png','image/png',Buffer.from('invalid').toString('base64')]),/invalid_file/);
  await assert.rejects(()=>db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)',[...args.slice(0,2),21,...args.slice(3)]),/id_conflict/);
  await assert.rejects(()=>db.query('select public.get_transfer_proof($1)',[id]),/admin_required/);
  await assert.rejects(()=>db.query('select public.confirm_transfer_proof($1)',[id]),/admin_required/);
  await assert.rejects(()=>db.query('select * from public.donation_transfer_proofs'),/permission denied/);
  await db.exec(`SELECT set_config('request.uid','${other}',false)`);
  await assert.rejects(()=>db.query('select public.submit_transfer_proof($1,$2,$3,$4,$5,$6,$7,$8)',args),/id_conflict/);
  await db.exec(`SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"app_metadata":{"role":"admin"}}',false)`);
  assert.equal((await db.query('select public.get_transfer_proof($1) as f',[id])).rows[0].f.name,'preuve.pdf');
  await db.query('select public.confirm_transfer_proof($1)',[id]);
  await assert.rejects(()=>db.query('select public.confirm_transfer_proof($1)',[id]),/not_found_or_processed/);
  await db.exec('RESET ROLE');
  const state=(await db.query('select d.status,d.user_id,c.confirmed_by from public.donor_donations d join public.donor_transfer_confirmations c on c.donation_id=d.id where d.id=$1',[id])).rows[0];
  assert.deepEqual(state,{status:'confirmed',user_id:member,confirmed_by:admin});
 } finally {await db.close();}
});
