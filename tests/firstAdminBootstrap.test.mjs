import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const OWNER = 'contact@amour-solidarite.org';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const migration = await readFile(
  new URL(
    '../supabase/migrations/20261201050000_reserve_first_administrator.sql',
    import.meta.url,
  ),
  'utf8',
);
async function fixture(existing = []) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
    CREATE ROLE supabase_auth_admin;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,
      raw_app_meta_data jsonb DEFAULT '{}'::jsonb,raw_user_meta_data jsonb DEFAULT '{}'::jsonb,is_anonymous boolean DEFAULT false);
    CREATE UNIQUE INDEX email_unique ON auth.users(lower(email));
    GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;
    GRANT INSERT,SELECT,UPDATE,DELETE ON auth.users TO supabase_auth_admin;`);
  for (const user of existing) await insert(db, ...user);
  await db.exec(migration);
  await db.exec(
    await readFile(
      new URL('../supabase/checks/first-administrator.sql', import.meta.url),
      'utf8',
    ),
  );
  return db;
}
async function insert(
  db,
  id,
  email,
  confirmed = false,
  metadata = {},
  appMetadata = {},
) {
  return db.query(
    'insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data) values ($1,$2,$3,$4,$5) returning *',
    [
      id,
      email,
      confirmed ? '2026-12-01T12:00:00Z' : null,
      metadata,
      appMetadata,
    ],
  );
}
async function state(db) {
  return (await db.query('select * from asm_private.first_admin_bootstrap'))
    .rows[0];
}
async function user(db, id) {
  return (await db.query('select * from auth.users where id=$1', [id])).rows[0];
}

test('premier admin : adresse réservée, rôle uniquement après confirmation, métadonnées utilisateur ignorées', async () => {
  const db = await fixture();
  try {
    assert.equal((await state(db)).state, 'armed');
    await assert.rejects(
      () =>
        insert(db, B, 'intrus@example.org', true, {
          role: 'admin',
          space: 'admin',
        }),
      /réservée/,
    );
    assert.equal((await state(db)).state, 'armed');
    await db.exec('SET ROLE supabase_auth_admin');
    const created = (
      await insert(
        db,
        A,
        OWNER,
        false,
        { role: 'admin', space: 'admin' },
        { provider: 'email', keep: 'value' },
      )
    ).rows[0];
    assert.equal(created.raw_app_meta_data.role, 'member');
    assert.equal(created.raw_app_meta_data.space, 'participant');
    assert.equal(created.raw_app_meta_data.keep, 'value');
    await db.exec('RESET ROLE');
    assert.equal((await state(db)).state, 'pending_confirmation');
    assert.equal((await state(db)).reserved_user_id, A);
    await assert.rejects(() => insert(db, B, 'other@example.org'), /réservée/);
    await assert.rejects(
      () =>
        db.query('update auth.users set email=$1 where id=$2', [
          'other@example.org',
          A,
        ]),
      /ne peut pas changer/,
    );
    await db.query(
      "update auth.users set raw_user_meta_data='{}' where id=$1",
      [A],
    );
    assert.equal((await user(db, A)).raw_app_meta_data.role, 'member');
    await db.exec('SET ROLE supabase_auth_admin');
    await db.query(
      'update auth.users set email_confirmed_at=now() where id=$1',
      [A],
    );
    await db.exec('RESET ROLE');
    assert.equal((await user(db, A)).raw_app_meta_data.role, 'admin');
    assert.equal((await user(db, A)).raw_app_meta_data.keep, 'value');
    const completed = await state(db);
    assert.equal(completed.state, 'completed');
    assert.ok(completed.completed_at);
    await insert(db, B, 'other@example.org', true, {
      role: 'admin',
      space: 'admin',
    });
    assert.notEqual((await user(db, B)).raw_app_meta_data.role, 'admin');
    // Consommer ne signifie pas maintenir indéfiniment le rôle : sa révocation est définitive pour la règle.
    await db.query(
      'update auth.users set raw_app_meta_data=raw_app_meta_data||\'{"role":"member"}\'::jsonb where id=$1',
      [A],
    );
    await db.query(
      'update auth.users set email_confirmed_at=now() where id=$1',
      [A],
    );
    assert.equal((await user(db, A)).raw_app_meta_data.role, 'member');
    assert.equal(
      (await state(db)).completed_at.getTime(),
      completed.completed_at.getTime(),
    );
    // Ni suppression du compte initial ni réinscription à la même adresse ne réarment.
    await db.query('delete from auth.users where id=$1', [A]);
    await insert(db, C, OWNER, true);
    assert.notEqual((await user(db, C)).raw_app_meta_data.role, 'admin');
    assert.equal((await state(db)).reserved_user_id, A);
  } finally {
    await db.close();
  }
});

test('réservation atomique : rollback, double requête, confirmation obligatoire et absence de réarmement après suppression', async () => {
  const db = await fixture();
  try {
    await assert.rejects(
      () => insert(db, A, OWNER, true),
      /sans confirmation automatique/,
    );
    assert.equal((await state(db)).state, 'armed');
    await db.exec('BEGIN');
    await insert(db, A, OWNER);
    assert.equal((await state(db)).state, 'pending_confirmation');
    await db.exec('ROLLBACK');
    assert.equal((await state(db)).state, 'armed');
    assert.equal(await user(db, A), undefined);
    // Deux requêtes sont soumises ensemble au moteur embarqué ; elles partagent le même verrou singleton.
    // La vraie contention de plusieurs connexions doit aussi être testée sur Supabase hébergé.
    const results = await Promise.allSettled([
      insert(db, A, OWNER),
      insert(db, B, OWNER.toUpperCase()),
    ]);
    assert.equal(
      results.filter((result) => result.status === 'fulfilled').length,
      1,
    );
    const reservation = await state(db);
    assert.equal(reservation.state, 'pending_confirmation');
    await db.query(
      'update auth.users set email_confirmed_at=now() where id=$1',
      [reservation.reserved_user_id],
    );
    const admins = (
      await db.query(
        "select * from auth.users where raw_app_meta_data->>'role'='admin'",
      )
    ).rows;
    assert.equal(admins.length, 1);
    const saved = await state(db);
    assert.equal(saved.state, 'completed');
    assert.equal(saved.reserved_user_id, admins[0].id);
    await db.query('delete from auth.users');
    await insert(db, C, OWNER, true);
    assert.notEqual((await user(db, C)).raw_app_meta_data.role, 'admin');
    assert.equal((await state(db)).state, 'completed');
    assert.match(migration, /FOR UPDATE/);
    assert.match(
      migration,
      /LOCK TABLE auth\.users IN SHARE ROW EXCLUSIVE MODE/,
    );
  } finally {
    await db.close();
  }
  const pending = await fixture();
  try {
    await insert(pending, A, OWNER);
    await pending.query('delete from auth.users');
    await assert.rejects(() => insert(pending, B, OWNER), /réservée/);
    assert.equal((await state(pending)).state, 'pending_confirmation');
  } finally {
    await pending.close();
  }
});

test('base déjà peuplée : aucune promotion rétroactive, même pour l’adresse réservée ou un faux rôle utilisateur', async () => {
  for (const existing of [
    [[A, OWNER, false, { role: 'admin' }]],
    [
      [
        A,
        'existing@example.org',
        true,
        {},
        { role: 'admin', provider: 'email' },
      ],
    ],
  ]) {
    const db = await fixture(existing);
    try {
      assert.equal((await state(db)).state, 'blocked_existing_users');
      const before = (await user(db, A)).raw_app_meta_data;
      await db.query(
        'update auth.users set email_confirmed_at=now() where id=$1',
        [A],
      );
      assert.deepEqual((await user(db, A)).raw_app_meta_data, before);
      if (existing[0][1] !== OWNER) await insert(db, B, OWNER, true);
      assert.equal((await state(db)).state, 'blocked_existing_users');
      await db.query('delete from auth.users');
      await insert(db, C, OWNER, true);
      assert.notEqual((await user(db, C)).raw_app_meta_data.role, 'admin');
    } finally {
      await db.close();
    }
  }
});

test('sécurité bootstrap : schéma privé, pas de lecture/écriture/RPC client ou service_role, identités anonymes refusées', async () => {
  const db = await fixture();
  try {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      await db.exec(`SET ROLE ${role}`);
      for (const sql of [
        'select * from asm_private.first_admin_bootstrap',
        "update asm_private.first_admin_bootstrap set state='armed'",
        'delete from asm_private.first_admin_bootstrap',
        'select asm_private.reserve_first_administrator()',
      ])
        await assert.rejects(() => db.query(sql), /permission denied/);
      await assert.rejects(
        () => db.query('update auth.users set email_confirmed_at=now()'),
        /permission denied/,
      );
      await db.exec('RESET ROLE');
    }
    await assert.rejects(
      () =>
        db.query(
          'insert into auth.users(id,email,is_anonymous) values ($1,$2,true)',
          [A, OWNER],
        ),
      /identité e-mail/,
    );
    await assert.rejects(() => insert(db, A, null), /réservée/);
    assert.equal((await state(db)).state, 'armed');
    const functionInfo = (
      await db.query(
        "select p.prosecdef,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='asm_private' and p.proname='reserve_first_administrator'",
      )
    ).rows[0];
    assert.equal(functionInfo.prosecdef, true);
    assert.ok(
      functionInfo.proconfig.some((value) => value.startsWith('search_path=')),
    );
  } finally {
    await db.close();
  }
});

test('changement d’adresse : nouvelle réservation sans réarmement ni promotion', async () => {
  const update = await readFile(new URL('../supabase/migrations/20261217130000_update_first_admin_email.sql', import.meta.url), 'utf8');
  const db = await fixture();
  try {
    await db.exec(update);
    assert.equal((await state(db)).reserved_email, 'contact@as-mondial.com');
    await assert.rejects(() => insert(db, A, OWNER), /réservée/);
    await insert(db, B, 'contact@as-mondial.com');
    assert.equal((await state(db)).state, 'pending_confirmation');
    await db.query('update auth.users set email_confirmed_at=now() where id=$1', [B]);
    assert.equal((await user(db, B)).raw_app_meta_data.role, 'admin');
  } finally { await db.close(); }
  const pending = await fixture();
  try {
    await insert(pending, A, OWNER);
    await assert.rejects(() => pending.exec(update), /intervention opérateur/);
    await pending.exec('ROLLBACK');
    assert.equal((await state(pending)).reserved_email, OWNER);
    assert.equal((await state(pending)).state, 'pending_confirmation');
  } finally { await pending.close(); }
  const blocked = await fixture([[C, 'existing@example.org', true]]);
  try {
    await blocked.exec(update);
    assert.equal((await state(blocked)).state, 'blocked_existing_users');
    assert.equal((await state(blocked)).reserved_email, 'contact@as-mondial.com');
    assert.notEqual((await user(blocked, C)).raw_app_meta_data.role, 'admin');
  } finally { await blocked.close(); }
});
