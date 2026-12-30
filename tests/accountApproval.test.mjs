import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const sql = await readFile(new URL('../supabase/migrations/20261230120000_fix_account_request_approval.sql', import.meta.url), 'utf8');
const admin = '11111111-1111-4111-8111-111111111111';
const requestIds = ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-8ccc-cccccccccccc','dddddddd-dddd-4ddd-8ddd-dddddddddddd','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'];

test('validation admin : mot de passe conservé, UUID explicite, pas de changement de compte existant', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb $$;
      CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(auth.jwt()->>'role'='admin',false) $$;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, instance_id uuid, aud text, role text, email text, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, recovery_token text, email_change text, email_change_token_new text, email_change_token_current text, phone_change text, phone_change_token text, reauthentication_token text, is_anonymous boolean DEFAULT false);
      CREATE UNIQUE INDEX auth_user_email ON auth.users (lower(email));
      CREATE TABLE auth.identities(id uuid PRIMARY KEY, user_id uuid REFERENCES auth.users, provider_id text, provider text, identity_data jsonb, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
      CREATE TABLE public.account_requests(id uuid PRIMARY KEY, full_name text, email text, requested_space text, password_hash text, status text DEFAULT 'pending', user_id uuid, reviewed_by uuid, reviewed_at timestamptz, updated_at timestamptz DEFAULT now());
      INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ('${admin}','admin@example.org',now());
      INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data) VALUES ('22222222-2222-4222-8222-222222222222','existing@example.org',now(),'{"role":"admin","space":"commercial"}');
      INSERT INTO public.account_requests(id,full_name,email,requested_space,password_hash) VALUES
      ('${requestIds[0]}','Demande directe','direct@example.org','commercial','hash-direct'),
      ('${requestIds[1]}','Donation','donor@example.org','donateur','hash-donor'),
      ('${requestIds[2]}','Projet','project@example.org','participant','hash-project'),
      ('${requestIds[3]}','Existant','existing@example.org','participant','hash-existing'),
      ('${requestIds[4]}','Ancienne','old@example.org','participant',null);`);
    await db.exec(sql);
    await db.exec(`SET ROLE authenticated; SELECT set_config('request.uid','${admin}',false),set_config('request.jwt','{"role":"member"}',false)`);
    await assert.rejects(() => db.query("select public.decide_account_request($1,'approved')", [requestIds[0]]), /Administrateur/);
    await db.exec(`SELECT set_config('request.jwt','{"role":"admin"}',false)`);
    for (const [index, space] of ['commercial','donateur','participant'].entries()) {
      assert.equal((await db.query("select public.decide_account_request($1,'approved') as result", [requestIds[index]])).rows[0].result,'approved');
    }
    await assert.rejects(() => db.query("select public.decide_account_request($1,'approved')", [requestIds[3]]), /compte existe déjà/);
    await assert.rejects(() => db.query("select public.decide_account_request($1,'approved')", [requestIds[4]]), /sans mot de passe/);
    await db.exec('RESET ROLE');
    const rows = (await db.query('select r.status, u.id, u.encrypted_password, u.raw_app_meta_data, i.provider from public.account_requests r left join auth.users u on u.id=r.user_id left join auth.identities i on i.user_id=u.id where r.id=any($1::uuid[]) order by r.email',[requestIds.slice(0,3)])).rows;
    assert.equal(rows.length,3);
    assert.deepEqual(rows.map(row => row.encrypted_password).sort(), ['hash-direct','hash-donor','hash-project']);
    assert.deepEqual(rows.map(row => row.raw_app_meta_data.space).sort(), ['commercial','donateur','participant']);
    assert.ok(rows.every(row => row.status === 'approved' && row.id && row.provider === 'email'));
    const existing = (await db.query("select raw_app_meta_data from auth.users where email='existing@example.org'")).rows[0];
    assert.deepEqual(existing.raw_app_meta_data,{role:'admin',space:'commercial'});
    assert.equal((await db.query('select status from public.account_requests where id=$1',[requestIds[4]])).rows[0].status,'pending');
  } finally { await db.close(); }
});
