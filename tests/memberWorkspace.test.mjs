import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const source = await readFile(
  new URL('../src/lib/memberWorkspace.ts', import.meta.url),
  'utf8',
);
let js = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const backend =
  'data:text/javascript;base64,' +
  Buffer.from(
    "export const CONTENT_MODE='local'; export const getBackendClient=()=>{throw new Error('Pas de backend dans ce test.');};",
  ).toString('base64');
js = js.replaceAll("'./backend'", JSON.stringify(backend));
const member = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);
const participant = {
  id: 'participant-a',
  name: 'Amina',
  space: 'participant',
  email: 'a@example.org',
  role: 'Soumissionnaire',
};
const other = { ...participant, id: 'participant-b', name: 'Autre' };
const admin = { ...participant, id: 'admin', name: 'Admin', space: 'admin' };

test('messagerie locale : échanges réels, isolation des comptes et notifications de réponse', async () => {
  const storage = new Map();
  let events = 0;
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  globalThis.window = {
    dispatchEvent: () => {
      events++;
    },
  };
  try {
    assert.equal(
      (await member.loadMemberWorkspace(participant)).notifications.length,
      0,
    );
    await member.sendMemberMessage(participant, '  Bonjour admin !  ', {
      id: other.id,
      name: other.name,
    });
    assert.equal(
      (await member.loadMemberWorkspace(participant)).messages[0].body,
      'Bonjour admin !',
    );
    assert.equal((await member.loadMemberWorkspace(other)).messages.length, 0);
    assert.equal((await member.loadMemberWorkspace(admin)).messages.length, 1);
    await member.sendMemberMessage(other, 'Message privé B');
    await member.sendMemberMessage(
      admin,
      'Bonjour Amina, voici notre réponse.',
      { id: participant.id, name: participant.name },
    );
    let inbox = await member.loadMemberWorkspace(participant);
    assert.equal(inbox.messages.length, 2);
    assert.equal(inbox.notifications.length, 1);
    assert.equal(member.unreadNotifications(inbox.notifications), 1);
    assert.equal(
      (await member.loadMemberWorkspace(other)).notifications.length,
      0,
    );
    const notification = inbox.notifications[0];
    await member.markMemberNotificationsRead(other, [notification.id]);
    assert.equal(
      member.unreadNotifications(
        (await member.loadMemberWorkspace(participant)).notifications,
      ),
      1,
    );
    await member.markMemberNotificationsRead(participant, [notification.id]);
    inbox = await member.loadMemberWorkspace(participant);
    assert.equal(member.unreadNotifications(inbox.notifications), 0);
    const firstRead = inbox.notifications[0].read_at;
    await member.markMemberNotificationsRead(participant, [notification.id]);
    assert.equal(
      (await member.loadMemberWorkspace(participant)).notifications[0].read_at,
      firstRead,
    );
    assert.equal(
      member.memberConversations(
        (await member.loadMemberWorkspace(admin)).messages,
      ).length,
      2,
    );
    await assert.rejects(
      () => member.sendMemberMessage(admin, 'Sans destinataire'),
      /conversation/,
    );
    await assert.rejects(
      () => member.sendMemberMessage(participant, '  '),
      /4 000/,
    );
    await assert.rejects(
      () => member.sendMemberMessage(participant, 'a'.repeat(4001)),
      /4 000/,
    );
    await assert.rejects(
      () =>
        member.sendMemberMessage({ ...participant, space: 'unknown' }, 'Test'),
      /réservé/,
    );
    await assert.rejects(
      () => member.markMemberNotificationsRead(admin, [notification.id]),
      /refusé/,
    );
    assert.equal(
      member.safeAvatar('data:image/svg+xml;base64,PHN2Zz4='),
      false,
    );
    assert.equal(member.safeAvatar('https://example.org/a.jpg'), false);
    assert.equal(member.safeAvatar('data:image/jpeg;base64,/9j/2Q=='), true);
    await assert.rejects(
      () =>
        member.prepareAvatar(
          new File(['<svg/>'], 'avatar.svg', { type: 'image/svg+xml' }),
        ),
      /JPG/,
    );
    await assert.rejects(
      () =>
        member.prepareAvatar(
          new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.jpg', {
            type: 'image/jpeg',
          }),
        ),
      /5 Mo/,
    );
    const priorEvents = events;
    globalThis.localStorage.setItem = () => {
      throw new Error('Stockage plein');
    };
    await assert.rejects(
      () => member.sendMemberMessage(participant, 'Ne pas annoncer envoyé'),
      /Stockage plein/,
    );
    assert.equal(events, priorEvents);
    storage.set(member.MEMBER_STORAGE_KEY, 'broken');
    await assert.rejects(() => member.loadMemberWorkspace(participant));
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
});

test('migration espace membre : RLS des messages/profils/photos, notification serveur et lecture privée', async () => {
  const db = new PGlite();
  const a = '11111111-1111-4111-8111-111111111111',
    b = '22222222-2222-4222-8222-222222222222',
    adminId = '33333333-3333-4333-8333-333333333333';
  try {
    await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array(name,'/')$$;
      GRANT USAGE ON SCHEMA public,auth,storage TO anon,authenticated;
      GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;
      INSERT INTO auth.users(id) VALUES ('${a}'),('${b}'),('${adminId}');`);
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201000000_create_managed_catalogues.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201010000_create_member_workspace.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    await db.exec('SET ROLE anon');
    await assert.rejects(
      () => db.query('select * from public.member_messages'),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query('select * from public.member_profiles'),
      /permission denied/,
    );
    await db.exec('RESET ROLE;SET ROLE authenticated');
    const actor = async (id, admin = false) =>
      db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify({
          sub: id,
          app_metadata: admin ? { role: 'admin' } : { space: 'participant' },
          user_metadata: { role: 'admin' },
        }),
      ]);
    await actor(a);
    const insert = async (owner, sender, role, body = 'Bonjour') =>
      db.query(
        "insert into public.member_messages(owner_id,owner_name,sender_id,sender_name,sender_role,body,created_at) values ($1,'Participant',$2,'Compte',$3,$4,'2000-01-01') returning *",
        [owner, sender, role, body],
      );
    await assert.rejects(
      () => insert(b, a, 'participant'),
      /row-level security/,
    );
    await assert.rejects(
      () => insert(a, b, 'participant'),
      /row-level security/,
    );
    await assert.rejects(() => insert(a, a, 'admin'), /row-level security/);
    const first = (await insert(a, a, 'participant')).rows[0];
    assert.notEqual(new Date(first.created_at).getUTCFullYear(), 2000);
    await assert.rejects(
      () => insert(a, a, 'participant', ' '),
      /check constraint/,
    );
    await assert.rejects(
      () => insert(a, a, 'participant', 'a'.repeat(4001)),
      /check constraint/,
    );
    await db.query(
      'insert into public.member_profiles(user_id,avatar_path) values ($1,$2)',
      [a, `${a}/abcd.jpg`],
    );
    await assert.rejects(
      () =>
        db.query(
          'update public.member_profiles set avatar_path=$1 where user_id=$2',
          [`${b}/abcd.jpg`, a],
        ),
      /check constraint/,
    );
    await db.query(
      "insert into storage.objects(bucket_id,name) values ('profile-photos',$1)",
      [`${a}/abcd.jpg`],
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into storage.objects(bucket_id,name) values ('profile-photos',$1)",
          [`${b}/abcd.jpg`],
        ),
      /row-level security/,
    );
    await actor(b);
    assert.equal(
      (await db.query('select * from public.member_messages')).rows.length,
      0,
    );
    assert.equal(
      (await db.query('select * from public.member_profiles')).rows.length,
      0,
    );
    assert.equal(
      (await db.query('select * from storage.objects')).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'delete from storage.objects where name=$1 returning id',
          [`${a}/abcd.jpg`],
        )
      ).rows.length,
      0,
    );
    await insert(b, b, 'participant', 'Message B');
    await actor(adminId, true);
    assert.equal(
      (await db.query('select * from public.member_messages')).rows.length,
      2,
    );
    const reply = (
      await insert(a, adminId, 'admin', 'Réponse confidentielle A')
    ).rows[0];
    await assert.rejects(
      () => db.query("update public.member_messages set body='Modifié'"),
      /permission denied/,
    );
    await actor(b);
    assert.equal(
      (await db.query('select * from public.member_notifications')).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'update public.member_notifications set read_at=now() returning id',
        )
      ).rows.length,
      0,
    );
    await actor(a);
    const notifications = (
      await db.query('select * from public.member_notifications')
    ).rows;
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].message_id, reply.id);
    assert.equal(notifications[0].read_at, null);
    await assert.rejects(
      () => db.query("update public.member_notifications set body='Faux'"),
      /permission denied/,
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.member_notifications(owner_id,message_id,title,body) values ($1,$2,'Faux','Faux')",
          [a, first.id],
        ),
      /permission denied/,
    );
    const updated = (
      await db.query(
        "update public.member_notifications set read_at='2000-01-01' returning read_at",
      )
    ).rows[0];
    assert.notEqual(new Date(updated.read_at).getUTCFullYear(), 2000);
    assert.equal(
      (await db.query('select * from public.member_messages')).rows.length,
      2,
    );
    await db.query(
      'update public.member_profiles set avatar_path=null where user_id=$1',
      [a],
    );
    await db.query('delete from storage.objects where name=$1', [
      `${a}/abcd.jpg`,
    ]);

    // Extension donateur : même confidentialité et réponses admin, registre financier non modifiable.
    await db.exec('RESET ROLE');
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201020000_enable_donor_workspace.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const donor = '44444444-4444-4444-8444-444444444444';
    await db.query('insert into auth.users(id) values ($1)', [donor]);
    const ledger = await db.query(
      "insert into public.donor_donations(user_id,email,campaign_id,campaign_name,amount,frequency,method,status,provider_reference) values ($1,'donor@example.org',1,'Campagne historique',25,'oneTime','card','confirmed','provider-test-unique') returning id",
      [donor],
    );
    await db.exec('SET ROLE authenticated');
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: donor, app_metadata: { space: 'donateur' } }),
    ]);
    assert.equal(
      (await db.query('select * from public.donor_donations')).rows.length,
      1,
    );
    await assert.rejects(
      () => db.query('update public.donor_donations set amount=999'),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query('delete from public.donor_donations'),
      /permission denied/,
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.donor_donations(user_id,email,campaign_id,campaign_name,amount,frequency,method,status,provider_reference) values ($1,'donor@example.org',1,'Faux',999,'monthly','card','confirmed','forged')",
          [donor],
        ),
      /permission denied/,
    );
    await assert.rejects(
      () => insert(donor, donor, 'participant'),
      /row-level security/,
    );
    await assert.rejects(
      () => insert(donor, donor, 'admin'),
      /row-level security/,
    );
    await insert(donor, donor, 'donateur', 'Question donateur');
    await db.query(
      'insert into public.member_profiles(user_id,avatar_path) values ($1,$2)',
      [donor, `${donor}/abcd.jpg`],
    );
    await db.query(
      "insert into storage.objects(bucket_id,name) values ('profile-photos',$1)",
      [`${donor}/abcd.jpg`],
    );
    await actor(a);
    assert.equal(
      (await db.query('select * from public.donor_donations')).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'select * from public.member_messages where owner_id=$1',
          [donor],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(() => insert(a, a, 'donateur'), /row-level security/);
    await actor(adminId, true);
    assert.equal(
      (await db.query('select * from public.donor_donations')).rows[0].id,
      ledger.rows[0].id,
    );
    await insert(donor, adminId, 'admin', 'Réponse donateur');
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: donor, app_metadata: { space: 'donateur' } }),
    ]);
    assert.equal(
      (await db.query('select * from public.member_notifications')).rows.length,
      1,
    );
    await db.query('update public.member_notifications set read_at=now()');
    assert.ok(
      (await db.query('select read_at from public.member_notifications'))
        .rows[0].read_at,
    );

    // Extension commercial : CRM privé, dates/signatures et révisions, échanges avec l’admin.
    await db.exec('RESET ROLE');
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201030000_enable_commercial_workspace.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const commercial = '55555555-5555-4555-8555-555555555555',
      commercial2 = '66666666-6666-4666-8666-666666666666';
    await db.query('insert into auth.users(id) values ($1),($2)', [
      commercial,
      commercial2,
    ]);
    await db.exec('SET ROLE anon');
    await assert.rejects(
      () => db.query('select * from public.commercial_contacts'),
      /permission denied/,
    );
    await db.exec('RESET ROLE;SET ROLE authenticated');
    const commercialActor = async (id) =>
      db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify({ sub: id, app_metadata: { space: 'commercial' } }),
      ]);
    await commercialActor(commercial);
    const insertContact = async (owner, stage = 'prospecting', signed = null) =>
      db.query(
        "insert into public.commercial_contacts(owner_id,organization,amount,stage,signed_on) values ($1,'Organisation privée',250,$2,$3) returning *",
        [owner, stage, signed],
      );
    await assert.rejects(
      () => insertContact(commercial2),
      /row-level security/,
    );
    await assert.rejects(
      () => insertContact(commercial, 'signed'),
      /check constraint/,
    );
    const contact = (await insertContact(commercial)).rows[0];
    await assert.rejects(
      () =>
        db.query(
          'update public.commercial_contacts set revision=3 where id=$1',
          [contact.id],
        ),
      /revision/,
    );
    await db.query(
      "update public.commercial_contacts set stage='signed',signed_on='2026-12-01',revision=2 where id=$1 and revision=1",
      [contact.id],
    );
    assert.equal(
      (
        await db.query(
          'update public.commercial_contacts set revision=2 where id=$1 and revision=1 returning id',
          [contact.id],
        )
      ).rows.length,
      0,
    );
    await db.query(
      "insert into public.commercial_goals(owner_id,month,amount) values ($1,'2026-12-01',1000)",
      [commercial],
    );
    await db.query(
      "update public.commercial_goals set amount=1200,revision=2 where owner_id=$1 and month='2026-12-01' and revision=1",
      [commercial],
    );
    await assert.rejects(
      () =>
        db.query(
          "insert into public.commercial_goals(owner_id,month,amount) values ($1,'2027-01-02',1000)",
          [commercial],
        ),
      /check constraint/,
    );
    await insert(commercial, commercial, 'commercial', 'Question commerciale');
    await assert.rejects(
      () => insert(commercial, commercial, 'admin'),
      /row-level security/,
    );
    await commercialActor(commercial2);
    assert.equal(
      (await db.query('select * from public.commercial_contacts')).rows.length,
      0,
    );
    assert.equal(
      (await db.query('select * from public.commercial_goals')).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'delete from public.commercial_contacts where id=$1 returning id',
          [contact.id],
        )
      ).rows.length,
      0,
    );
    await actor(adminId, true);
    assert.equal(
      (await db.query('select * from public.commercial_contacts')).rows.length,
      0,
    ); // Pas de partage CRM implicite avec l’admin.
    await insert(commercial, adminId, 'admin', 'Réponse commerciale');
    await commercialActor(commercial);
    assert.equal(
      (await db.query('select * from public.member_notifications')).rows.length,
      1,
    );
    await db.query('update public.member_notifications set read_at=now()');
    await db.query(
      'delete from public.commercial_contacts where id=$1 and revision=2',
      [contact.id],
    );
    assert.equal(
      (await db.query('select * from public.commercial_contacts')).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});

test('connecteur Supabase membre : pagination privée, envoi, lecture et suppression de photo sans repli local', async () => {
  const remoteBackend =
    'data:text/javascript;base64,' +
    Buffer.from(
      "export const CONTENT_MODE='supabase'; export const getBackendClient=()=>globalThis.memberRemoteFake;",
    ).toString('base64');
  const remote = await import(
    'data:text/javascript;base64,' +
      Buffer.from(
        js.replaceAll(JSON.stringify(backend), JSON.stringify(remoteBackend)),
      ).toString('base64')
  );
  const responses = new Map(),
    calls = [],
    storageCalls = [];
  let events = 0;
  const queue = (table, ...values) =>
    responses.set(table, [...(responses.get(table) ?? []), ...values]);
  globalThis.window = {
    dispatchEvent: () => {
      events++;
    },
  };
  globalThis.localStorage = {
    getItem: () => {
      throw new Error('Ne jamais lire le stockage local en mode distant');
    },
  };
  globalThis.memberRemoteFake = {
    from(table) {
      const log = [['from', table]];
      calls.push(log);
      const query = {};
      for (const method of [
        'select',
        'order',
        'eq',
        'range',
        'insert',
        'upsert',
        'update',
        'in',
        'is',
        'maybeSingle',
      ])
        query[method] = (...args) => {
          log.push([method, ...args]);
          return query;
        };
      query.then = (resolve, reject) =>
        Promise.resolve(responses.get(table)?.shift()).then(resolve, reject);
      return query;
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'profile-photos');
        return {
          createSignedUrl: async (path, seconds) => {
            storageCalls.push(['signed', path, seconds]);
            return {
              data: { signedUrl: 'https://example.org/signed-avatar.jpg' },
              error: null,
            };
          },
          remove: async (paths) => {
            storageCalls.push(['remove', paths]);
            return { error: null };
          },
        };
      },
    },
  };
  try {
    const rows = Array.from({ length: 500 }, (_, index) => ({
      id: String(index),
      owner_id: participant.id,
      created_at: new Date().toISOString(),
    }));
    queue(
      'member_messages',
      { data: rows, error: null },
      { data: [{ ...rows[0], id: '500' }], error: null },
    );
    queue('member_notifications', { data: [], error: null });
    queue('member_profiles', {
      data: { avatar_path: `${participant.id}/abcd.jpg` },
      error: null,
    });
    const data = await remote.loadMemberWorkspace(participant);
    assert.equal(data.messages.length, 501);
    assert.equal(data.avatar, 'https://example.org/signed-avatar.jpg');
    const queries = calls.filter((log) => log[0][1] === 'member_messages');
    assert.deepEqual(
      queries.map((log) => log.find((op) => op[0] === 'range')),
      [
        ['range', 0, 499],
        ['range', 500, 999],
      ],
    );
    assert.ok(
      queries.every((log) =>
        log.some(
          (op) =>
            op[0] === 'eq' && op[1] === 'owner_id' && op[2] === participant.id,
        ),
      ),
    );
    queue('member_messages', { error: null });
    await remote.sendMemberMessage(participant, 'Message distant');
    assert.equal(
      calls.at(-1).find((op) => op[0] === 'insert')[1].owner_id,
      participant.id,
    );
    queue('member_messages', { error: { message: 'RLS' } });
    await assert.rejects(
      () => remote.sendMemberMessage(participant, 'Refusé'),
      /non envoyé/,
    );
    queue('member_notifications', { error: null });
    await remote.markMemberNotificationsRead(participant, ['notice-1']);
    assert.ok(
      calls
        .at(-1)
        .some(
          (op) =>
            op[0] === 'eq' && op[1] === 'owner_id' && op[2] === participant.id,
        ),
    );
    queue(
      'member_profiles',
      { data: { avatar_path: `${participant.id}/abcd.jpg` }, error: null },
      { error: null },
    );
    await remote.saveMemberAvatar(participant, null);
    assert.ok(
      storageCalls.some(
        (op) => op[0] === 'remove' && op[1][0] === `${participant.id}/abcd.jpg`,
      ),
    );
    const payload = calls.at(-1).find((op) => op[0] === 'upsert')[1];
    assert.equal(payload.avatar_path, null);
    assert.equal(payload.user_id, participant.id);
    queue('member_messages', { data: null, error: { message: 'offline' } });
    queue('member_notifications', { data: [], error: null });
    queue('member_profiles', { data: null, error: null });
    await assert.rejects(
      () => remote.loadMemberWorkspace(participant),
      /Impossible de charger/,
    );
    assert.equal(events, 3);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
    delete globalThis.memberRemoteFake;
  }
});
