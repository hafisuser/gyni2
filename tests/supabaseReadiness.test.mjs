import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import {
  checkSupabaseConfig,
  parseEnv,
} from '../scripts/check-supabase-config.mjs';
import {
  parseRoleArgs,
  provisionRole,
} from '../scripts/provision-supabase-role.mjs';

const uuid = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const admin = '33333333-3333-4333-8333-333333333333';

test('préparation Supabase : variables publiques, secrets refusés et validation sans fuite', () => {
  const valid = {
    VITE_CONTENT_BACKEND: 'supabase',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_example',
  };
  assert.equal(checkSupabaseConfig(valid).errors.length, 0);
  assert.equal(checkSupabaseConfig({}).mode, 'local');
  for (const patch of [
    { VITE_CONTENT_BACKEND: 'typo' },
    { VITE_SUPABASE_URL: 'http://example.org' },
    { VITE_SUPABASE_URL: 'https://user:pass@example.org' },
    { VITE_SUPABASE_URL: 'https://example.org/path' },
    { VITE_SUPABASE_ANON_KEY: 'sb_secret_dont_print' },
    { VITE_SUPABASE_ANON_KEY: '' },
    { VITE_SMTP_PASSWORD: 'do-not-print' },
    { VITE_RESEND_API_KEY: 'do-not-print' },
    { VITE_UPSTASH_REDIS_REST_TOKEN: 'do-not-print' },
    { VITE_CONTACT_RATE_LIMIT_SALT: 'do-not-print' },
  ]) {
    const result = checkSupabaseConfig({ ...valid, ...patch });
    assert.ok(result.errors.length);
    assert.equal(JSON.stringify(result).includes('dont_print'), false);
    assert.equal(JSON.stringify(result).includes('do-not-print'), false);
  }
  const key =
    'e30.' +
    Buffer.from(JSON.stringify({ role: 'service_role' })).toString(
      'base64url',
    ) +
    '.sig';
  assert.ok(
    checkSupabaseConfig({ ...valid, VITE_SUPABASE_ANON_KEY: key }).errors
      .length,
  );
  assert.ok(checkSupabaseConfig({ ...valid, VITE_RANDOM: key }).errors.length);
  const anon =
    'e30.' +
    Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url') +
    '.sig';
  assert.equal(
    checkSupabaseConfig({ ...valid, VITE_SUPABASE_ANON_KEY: anon }).errors
      .length,
    0,
  );
  assert.equal(
    checkSupabaseConfig({
      ...valid,
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
    }).errors.length,
    0,
  );
  assert.deepEqual(
    parseEnv(
      '# comment\nVITE_CONTENT_BACKEND="local"\nexport KEY=value # note\nEMPTY=',
    ),
    { VITE_CONTENT_BACKEND: 'local', KEY: 'value', EMPTY: '' },
  );
  assert.throws(() => parseEnv('not dotenv'));
  assert.throws(() => parseEnv('KEY="unclosed'));
});

test('rôles Supabase : simulation par défaut, utilisateur existant et app_metadata seulement', async () => {
  const opts = parseRoleArgs(['--user-id', uuid, '--space', 'commercial']);
  assert.equal(opts.apply, false);
  assert.equal(opts.admin, false);
  assert.throws(() => parseRoleArgs(['--user-id', 'fake', '--space', 'admin']));
  assert.throws(() => parseRoleArgs(['--password', 'secret']));
  const calls = [];
  const client = {
    auth: {
      admin: {
        getUserById: async (id) => {
          assert.equal(id, uuid);
          return {
            data: {
              user: {
                app_metadata: { provider: 'email', role: 'admin', keep: 'yes' },
              },
            },
            error: null,
          };
        },
        updateUserById: async (id, values) => {
          calls.push([id, values]);
          return { data: {}, error: null };
        },
      },
    },
  };
  const plan = await provisionRole(opts, client);
  assert.deepEqual(plan, {
    space: 'commercial',
    role: 'member',
    applied: false,
  });
  assert.equal(calls.length, 0);
  await provisionRole({ ...opts, apply: true, admin: true }, client);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [
    uuid,
    {
      app_metadata: {
        provider: 'email',
        role: 'admin',
        keep: 'yes',
        space: 'commercial',
      },
    },
  ]);
  await provisionRole({ ...opts, apply: true }, client);
  assert.equal(calls[1][1].app_metadata.role, 'member');
  await assert.rejects(
    () =>
      provisionRole(opts, {
        auth: {
          admin: {
            getUserById: async () => ({ data: { user: null }, error: {} }),
          },
        },
      }),
    /introuvable/,
  );
});

test('toutes les migrations : RLS, dossiers privés, quarantaine et écritures serveur uniquement', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE TABLE auth.users(
        id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,
        raw_app_meta_data jsonb,raw_user_meta_data jsonb,is_anonymous boolean DEFAULT false
      );
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array(name,'/')$$;
      GRANT USAGE ON SCHEMA public,auth,storage TO anon,authenticated,service_role;
      GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;
      GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO service_role;
      INSERT INTO auth.users(id) VALUES ('${uuid}'),('${other}'),('${admin}');`);
    for (const file of (
      await readdir(new URL('../supabase/migrations/', import.meta.url))
    )
      .filter((n) => n.endsWith('.sql'))
      .sort()) {
      await db.exec(
        await readFile(
          new URL('../supabase/migrations/' + file, import.meta.url),
          'utf8',
        ),
      );
      if (file.startsWith('20261124')) {
        await db.query(
          "insert into public.donations(full_name,email,amount) values ('Ancienne intention','old@example.org',10)",
        );
        await db.query(
          "insert into public.volunteer_applications(full_name,email) values ('Ancienne demande','old@example.org')",
        );
      }
    }
    assert.equal(
      (await db.query('select * from public.legacy_donation_intents')).rows
        .length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.legacy_volunteer_applications'))
        .rows.length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.donor_donations')).rows.length,
      0,
    );
    await db.exec(
      await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'),
    );
    await db.exec(
      await readFile(
        new URL('../supabase/checks/readiness.sql', import.meta.url),
        'utf8',
      ),
    );
    await db.exec(
      await readFile(
        new URL('../supabase/checks/first-administrator.sql', import.meta.url),
        'utf8',
      ),
    );
    const tables = [
      'legacy_donation_intents',
      'legacy_volunteer_applications',
      'account_requests',
      'volunteer_applications',
      'newsletter_subscriptions',
      'project_applications',
      'project_application_files',
      'application_events',
      'delivery_jobs',
      'payment_webhook_events',
    ];
    await db.exec('SET ROLE anon');
    for (const table of tables)
      await assert.rejects(
        () => db.query(`select * from public.${table}`),
        /permission denied/,
      );
    await db.exec('RESET ROLE; SET ROLE authenticated');
    const actor = async (id, metadata = { space: 'participant' }) =>
      db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify({
          sub: id,
          app_metadata: metadata,
          user_metadata: { role: 'admin' },
        }),
      ]);
    await actor(uuid);
    for (const table of tables) {
      await assert.rejects(
        () => db.query(`insert into public.${table} default values`),
        /permission denied/,
      );
      await assert.rejects(
        () => db.query(`delete from public.${table}`),
        /permission denied/,
      );
    }
    await assert.rejects(
      () =>
        db.query(
          "insert into public.volunteer_applications(full_name,email) values ('Demo','demo@example.org')",
        ),
      /permission denied/,
    );
    await db.exec('RESET ROLE;SET ROLE service_role');
    const app = (
      await db.query(
        "insert into public.project_applications(owner_id,program_id,program_title,program_revision,fields,consent_version,consented_at,idempotency_key) values ($1,1,'Programme',1,'{}','v1',now(),gen_random_uuid()) returning *",
        [uuid],
      )
    ).rows[0];
    await assert.rejects(
      () =>
        db.query(
          "update public.project_applications set status='submitted' where id=$1",
          [app.id],
        ),
      /check constraint/,
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.project_applications(owner_id,program_id,program_title,program_revision,fields,consent_version,consented_at,idempotency_key) values ($1,1,'Programme',1,'{}','v1',now(),$2)",
          [uuid, app.idempotency_key],
        ),
      /unique constraint/,
    );
    await db.query(
      "insert into public.account_requests(user_id,full_name,email,requested_space,consent_version,consented_at,idempotency_key) values ($1,'Candidat','test@example.org','participant','v1',now(),gen_random_uuid())",
      [uuid],
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.account_requests(full_name,email,requested_space,consent_version,consented_at,idempotency_key) values ('Other','TEST@example.org','participant','v1',now(),gen_random_uuid())",
        ),
      /unique constraint/,
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.account_requests(full_name,email,requested_space,consent_version,consented_at,idempotency_key) values ('Admin','admin@example.org','admin','v1',now(),gen_random_uuid())",
        ),
      /check constraint/,
    );
    await db.query(
      "insert into public.volunteer_applications(full_name,email,consent_version,consented_at,idempotency_key) values ('Volontaire','v@example.org','v1',now(),gen_random_uuid())",
    );
    await db.query(
      "insert into public.newsletter_subscriptions(email,locale,consent_version,consented_at) values ('n@example.org','fr','v1',now())",
    );
    await assert.rejects(
      () =>
        db.query(
          "update public.newsletter_subscriptions set status='subscribed'",
        ),
      /check constraint/,
    );
    const fileId = '44444444-4444-4444-8444-444444444444',
      path = `${uuid}/${app.id}/${fileId}`;
    const insertFile = (owner = uuid, size = 100) =>
      db.query(
        "insert into public.project_application_files(id,application_id,owner_id,kind,original_name,mime_type,size_bytes,sha256,storage_path) values ($1,$2,$3,'description','test.pdf','application/pdf',$4,$5,$6)",
        [
          fileId,
          app.id,
          owner,
          size,
          'a'.repeat(64),
          `${owner}/${app.id}/${fileId}`,
        ],
      );
    await assert.rejects(() => insertFile(other), /foreign key constraint/);
    await assert.rejects(() => insertFile(uuid, 5242881), /check constraint/);
    await insertFile();
    await db.query(
      "insert into storage.objects(bucket_id,name) values ('application-quarantine',$1),('application-documents',$1)",
      [path],
    );
    await db.query(
      "insert into public.application_events(application_id,actor_id,event_type) values ($1,$2,'created')",
      [app.id, uuid],
    );
    await db.exec('RESET ROLE;SET ROLE authenticated');
    await actor(uuid);
    assert.equal(
      (await db.query('select * from public.project_applications')).rows.length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.project_application_files')).rows
        .length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.application_events')).rows.length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.account_requests')).rows.length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.volunteer_applications')).rows
        .length,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select * from storage.objects where bucket_id like 'application-%'",
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into storage.objects(bucket_id,name) values ('application-quarantine','fake')",
        ),
      /row-level security/,
    );
    await db.exec('RESET ROLE;SET ROLE service_role');
    await db.query(
      "update public.project_application_files set scan_status='clean',storage_bucket='application-documents',scanned_at=now() where id=$1",
      [fileId],
    );
    await db.exec('RESET ROLE;SET ROLE authenticated');
    await actor(uuid);
    assert.equal(
      (
        await db.query(
          "select * from storage.objects where bucket_id like 'application-%'",
        )
      ).rows.length,
      1,
    );
    await actor(other);
    for (const table of [
      'project_applications',
      'project_application_files',
      'application_events',
      'account_requests',
      'volunteer_applications',
    ])
      assert.equal(
        (await db.query(`select * from public.${table}`)).rows.length,
        0,
      );
    assert.equal(
      (
        await db.query(
          "select * from storage.objects where bucket_id like 'application-%'",
        )
      ).rows.length,
      0,
    );
    await actor(admin, { role: 'admin' });
    assert.equal(
      (await db.query('select * from public.project_applications')).rows.length,
      1,
    );
    assert.equal(
      (await db.query('select * from public.volunteer_applications')).rows
        .length,
      1,
    );
    for (const table of [
      'newsletter_subscriptions',
      'delivery_jobs',
      'payment_webhook_events',
    ])
      await assert.rejects(
        () => db.query(`select * from public.${table}`),
        /permission denied/,
      );
    await assert.rejects(
      () =>
        db.query("update public.project_applications set status='accepted'"),
      /permission denied/,
    );
    // Les helpers utilisés par RLS/CHECK sont exécutables, mais sans SECURITY DEFINER.
    for (const fn of ['cms_is_admin()', 'cms_valid_content(text,jsonb)']) {
      assert.equal(
        (
          await db.query(
            'select prosecdef from pg_proc where oid=$1::regprocedure',
            ['public.' + fn],
          )
        ).rows[0].prosecdef,
        false,
      );
      for (const role of ['anon', 'authenticated', 'service_role']) {
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1, $2, 'EXECUTE') as allowed",
              [role, 'public.' + fn],
            )
          ).rows[0].allowed,
          true,
        );
      }
    }
    const internalFunctions = [
      'cms_audit_write()',
      'cms_before_write()',
      'commercial_stamp_write()',
      'member_notify_admin_reply()',
      'member_stamp_message()',
      'member_stamp_read()',
    ];
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`RESET ROLE;SET ROLE ${role}`);
      for (const fn of internalFunctions) {
        await assert.rejects(
          () => db.query(`select public.${fn}`),
          /permission denied/,
        );
      }
      assert.equal(
        (
          await db.query(
            "select public.cms_valid_content('campaigns','{}'::jsonb) as valid",
          )
        ).rows[0].valid,
        false,
      );
    }

    // Non-régression après les NEUF migrations, pas seulement les ACL :
    // les six triggers fonctionnent toujours lors des écritures autorisées.
    await actor(admin, { role: 'admin' });
    const campaign = (
      await db.query(
        'select id,revision,content from public.cms_campaigns order by id limit 1',
      )
    ).rows[0];
    const auditBefore = (
      await db.query('select count(*)::int as total from public.cms_audit_log')
    ).rows[0].total;
    const changed = await db.query(
      'update public.cms_campaigns set content=$1,revision=revision+1 where id=$2 returning revision,updated_by',
      [campaign.content, campaign.id],
    );
    assert.equal(changed.rows[0].revision, campaign.revision + 1);
    assert.equal(changed.rows[0].updated_by, admin);
    assert.equal(
      (
        await db.query(
          'select count(*)::int as total from public.cms_audit_log',
        )
      ).rows[0].total,
      auditBefore + 1,
    );
    await assert.rejects(
      () =>
        db.query(
          "update public.cms_campaigns set content='{}'::jsonb,revision=revision+1 where id=$1",
          [campaign.id],
        ),
      /check constraint/,
    );
    const message = (
      await db.query(
        "insert into public.member_messages(owner_id,owner_name,sender_id,sender_name,sender_role,body,created_at) values ($1,'Candidat',$2,'Admin','admin','Réponse après verrouillage','2000-01-01') returning id,created_at",
        [uuid, admin],
      )
    ).rows[0];
    assert.ok(new Date(message.created_at).getUTCFullYear() > 2000);
    await actor(uuid);
    const notification = (
      await db.query(
        'select * from public.member_notifications where message_id=$1',
        [message.id],
      )
    ).rows[0];
    assert.equal(notification.owner_id, uuid);
    const read = (
      await db.query(
        "update public.member_notifications set read_at='2000-01-01' where id=$1 returning read_at",
        [notification.id],
      )
    ).rows[0];
    assert.ok(new Date(read.read_at).getUTCFullYear() > 2000);
    await actor(uuid, { space: 'commercial' });
    const contact = (
      await db.query(
        "insert into public.commercial_contacts(owner_id,organization) values ($1,'Structure de test') returning id",
        [uuid],
      )
    ).rows[0];
    assert.equal(
      (
        await db.query(
          'update public.commercial_contacts set revision=revision+1 where id=$1 returning revision',
          [contact.id],
        )
      ).rows[0].revision,
      2,
    );
    await db.exec('RESET ROLE;SET ROLE service_role');
    for (const fn of [
      'cms_audit_write()',
      'cms_before_write()',
      'commercial_stamp_write()',
      'member_notify_admin_reply()',
      'member_stamp_message()',
      'member_stamp_read()',
    ])
      assert.ok(
        (
          await db.query(
            "select has_function_privilege('service_role','public.' || $1, 'EXECUTE')",
            [fn],
          )
        ).rows[0].has_function_privilege,
        `service_role doit garder EXECUTE sur ${fn}`,
      );
  } finally {
    await db.close();
  }
});
