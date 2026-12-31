import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = await readFile(new URL('../supabase/migrations/20261217120000_manual_bank_transfer_declarations.sql', import.meta.url), 'utf8');
const donor = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const admin = '33333333-3333-4333-8333-333333333333';
const declaration = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

test('déclarations : isolation, idempotence, validation et confirmation réservée à l’admin', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt',true),''),'{}')::jsonb $$;
      CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, is_anonymous boolean DEFAULT false);
      INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ('${donor}','donor@example.org',now()),('${other}','other@example.org',now()),('${admin}','admin@example.org',now());
      CREATE FUNCTION public.cms_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false) $$;
      CREATE TABLE public.cms_campaigns(id bigint PRIMARY KEY,content jsonb);
      INSERT INTO public.cms_campaigns VALUES (5,'{"name":{"fr":"Quinto"}}');
      CREATE TABLE public.donor_donations(id uuid PRIMARY KEY,user_id uuid NOT NULL,email text NOT NULL,campaign_id bigint NOT NULL,campaign_name text NOT NULL,amount numeric(12,2) NOT NULL,frequency text NOT NULL,method text NOT NULL,status text NOT NULL,provider_reference text NOT NULL UNIQUE,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
      ALTER TABLE public.donor_donations ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA auth TO authenticated; GRANT SELECT ON public.donor_donations TO authenticated;
      CREATE POLICY donor_read ON public.donor_donations FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.cms_is_admin());`);
    await db.exec(migration);
    const login = async (id, metadata) => db.exec(`SET ROLE authenticated; SELECT set_config('request.uid','${id}',false),set_config('request.jwt','${JSON.stringify({app_metadata: metadata})}',false)`);
    await login(donor, {space:'donateur'});
    await assert.rejects(() => db.exec(`INSERT INTO public.donor_donations(id) VALUES ('${declaration}')`));
    await assert.rejects(() => db.query('select public.declare_bank_transfer($1,5,$2)', [declaration, 1.001]));
    await assert.rejects(() => db.query('select public.declare_bank_transfer($1,999,25)', [declaration]));
    await db.query('select public.declare_bank_transfer($1,5,25)', [declaration]);
    await db.query('select public.declare_bank_transfer($1,5,25)', [declaration]);
    assert.equal((await db.query('select * from public.donor_donations')).rows.length, 1);
    assert.equal((await db.query('select status from public.donor_donations')).rows[0].status, 'pending');
    await assert.rejects(() => db.query('select public.declare_bank_transfer($1,5,26)', [declaration]));
    await assert.rejects(() => db.query('select public.confirm_bank_transfer($1)', [declaration]));
    await login(other, {space:'donateur'});
    assert.equal((await db.query('select * from public.donor_donations')).rows.length, 0);
    await assert.rejects(() => db.query('select public.declare_bank_transfer($1,5,25)', [declaration]));
    await login(admin, {role:'admin'});
    await db.query('select public.confirm_bank_transfer($1)', [declaration]);
    await assert.rejects(() => db.query('select public.confirm_bank_transfer($1)', [declaration]));
    assert.equal((await db.query('select status from public.donor_donations')).rows[0].status, 'confirmed');
    await assert.rejects(() => db.query('select * from public.donor_transfer_confirmations'));
    await db.exec('RESET ROLE');
    assert.equal((await db.query('select confirmed_by from public.donor_transfer_confirmations')).rows[0].confirmed_by, admin);
    const memberMigration = await readFile(new URL('../supabase/migrations/20261219120000_member_bank_transfers.sql', import.meta.url), 'utf8');
    await db.exec(memberMigration);
    for (const [role, id] of [['participant','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'], ['commercial','cccccccc-cccc-4ccc-8ccc-cccccccccccc']]) {
      await login(other, {space:role});
      await db.query('select public.declare_bank_transfer($1,5,30)', [id]);
      const own = (await db.query('select user_id,status from public.donor_donations where id=$1', [id])).rows[0];
      assert.equal(own.user_id, other);
      assert.equal(own.status, 'pending');
      assert.equal((await db.query('select auth.jwt() as jwt')).rows[0].jwt.app_metadata.space, role);
    }
    await login(other, {space:'unapproved'});
    await assert.rejects(() => db.query('select public.declare_bank_transfer($1,5,30)', ['dddddddd-dddd-4ddd-8ddd-dddddddddddd']));
    await db.exec('RESET ROLE');
  } finally { await db.close(); }
});
