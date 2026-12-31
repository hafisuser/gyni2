import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const urls = new Map();
async function moduleUrl(name) {
  if (urls.has(name)) return urls.get(name);
  let source = await readFile(
    new URL(`../src/lib/${name}.ts`, import.meta.url),
    'utf8',
  );
  if (name === 'backend')
    source =
      "export const CONTENT_MODE='local'; export function getBackendClient(){throw new Error('Pas de base dans ce test.');}";
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  for (const dependency of [
    'campaigns',
    'projects',
    'contentValidation',
    'backend',
  ]) {
    if (js.includes(`'./${dependency}'`))
      js = js.replaceAll(
        `'./${dependency}'`,
        JSON.stringify(await moduleUrl(dependency)),
      );
  }
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  urls.set(name, url);
  return url;
}
const { validateContent, newContent, safeImageUrl } = await import(
  await moduleUrl('contentValidation')
);
const { CAMPAIGNS } = await import(await moduleUrl('campaigns'));
const { PROJECT_CALLS } = await import(await moduleUrl('projects'));
const repository = await import(await moduleUrl('contentRepository'));

test('tous les contenus initiaux sont valides ; les montants et textes sont contrôlés', () => {
  for (const item of CAMPAIGNS)
    assert.doesNotThrow(() => validateContent('campaigns', item));
  for (const item of PROJECT_CALLS)
    assert.doesNotThrow(() => validateContent('project_calls', item));
  for (const kind of ['campaigns', 'project_calls'])
    assert.doesNotThrow(() => validateContent(kind, newContent(kind)));
  for (const patch of [
    { goal: 0 },
    { goal: -1 },
    { raised: NaN },
    { raised: Infinity },
    { supporters: 1.5 },
    { daysLeft: -1 },
    { category: 'fake' },
    { name: { fr: 'titre' } },
    { image: 'javascript:alert(1)' },
    { image: '//host/image.png' },
  ])
    assert.throws(() =>
      validateContent('campaigns', { ...CAMPAIGNS[0], ...patch }),
    );
  for (const patch of [
    { budget: 0 },
    { title: '' },
    { applicants: [] },
    { conditions: [''] },
    { fundingRange: { min: 20, max: 10, unit: 'projet' } },
  ])
    assert.throws(() =>
      validateContent('project_calls', { ...PROJECT_CALLS[0], ...patch }),
    );
  assert.equal(safeImageUrl('data:image/svg+xml,test'), false);
  assert.equal(safeImageUrl('/images/test.jpg'), true);
  assert.doesNotThrow(() =>
    validateContent('campaigns', {
      ...CAMPAIGNS[0],
      raised: CAMPAIGNS[0].goal * 1.5,
    }),
  );
});

test('le dépôt local gère création, modification, suppression, concurrence et erreurs sans faux succès', async () => {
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
  let catalogue = await repository.loadCatalogue();
  assert.equal(catalogue.campaigns.length, CAMPAIGNS.length);
  const item = newContent('campaigns');
  item.name.fr = 'Nouvelle collecte test';
  await repository.saveContent('campaigns', item, null);
  await assert.rejects(
    () => repository.saveContent('campaigns', item, null),
    /changé/,
  );
  await repository.saveContent('campaigns', { ...item, raised: 120 }, 1);
  await assert.rejects(
    () => repository.saveContent('campaigns', { ...item, raised: 240 }, 1),
    /changé/,
  );
  await assert.rejects(
    () => repository.deleteContent('campaigns', item.id, 1),
    /changé/,
  );
  catalogue = await repository.loadCatalogue();
  assert.equal(
    catalogue.campaigns.find((r) => r.item.id === item.id).item.raised,
    120,
  );
  await repository.deleteContent('campaigns', item.id, 2);
  assert.equal(
    (await repository.loadCatalogue()).campaigns.length,
    CAMPAIGNS.length,
  );
  assert.equal(events, 3);
  globalThis.localStorage.setItem = () => {
    throw new Error('Quota dépassé');
  };
  await assert.rejects(
    () => repository.saveContent('campaigns', item, null),
    /Quota/,
  );
  assert.equal(events, 3);
  storage.set('asm-content-v1', '{broken');
  await assert.rejects(() => repository.loadCatalogue());
  storage.set(
    'asm-content-v1',
    JSON.stringify({ campaigns: [], project_calls: [] }),
  );
  assert.deepEqual(await repository.loadCatalogue(), {
    campaigns: [],
    project_calls: [],
  });
  delete globalThis.window;
  delete globalThis.localStorage;
});

test('migration PostgreSQL : seed, RLS publique/admin, validation serveur, concurrence et audit', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
      GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;`);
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
      await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'),
    );
    assert.equal(
      (await db.query('select count(*)::int n from public.cms_campaigns'))
        .rows[0].n,
      CAMPAIGNS.length,
    );
    assert.equal(
      (await db.query('select count(*)::int n from public.cms_project_calls'))
        .rows[0].n,
      PROJECT_CALLS.length,
    );
    await db.exec('SET ROLE anon');
    assert.equal(
      (await db.query('select count(*)::int n from public.cms_campaigns'))
        .rows[0].n,
      CAMPAIGNS.length,
    );
    await assert.rejects(
      () => db.exec('delete from public.cms_campaigns where id=1'),
      /permission denied/,
    );
    await assert.rejects(
      () => db.exec('select * from public.cms_audit_log'),
      /permission denied/,
    );
    await db.exec('RESET ROLE; SET ROLE authenticated');
    const sub = '12345678-1234-4234-8234-123456789abc';
    const claims = async (value) =>
      db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify(value),
      ]);
    await claims({ sub, app_metadata: {}, user_metadata: { role: 'admin' } });
    const original = CAMPAIGNS[0];
    const { id, ...content } = original;
    await assert.rejects(
      () =>
        db.query(
          'insert into public.cms_campaigns (id,content) values ($1,$2)',
          [999, content],
        ),
      /row-level security/,
    );
    assert.equal(
      (
        await db.query(
          'update public.cms_campaigns set revision=revision+1 where id=1 returning id',
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          'delete from public.cms_campaigns where id=1 returning id',
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (await db.query('select * from public.cms_audit_log')).rows.length,
      0,
    );
    await claims({ sub, app_metadata: { role: 'admin' } });
    await db.query(
      'insert into public.cms_campaigns (id,content) values ($1,$2)',
      [999, content],
    );
    await db.query(
      "update public.cms_campaigns set content=jsonb_set(content,'{raised}','999'),revision=2 where id=999 and revision=1 returning id",
    );
    assert.equal(
      (
        await db.query(
          'update public.cms_campaigns set revision=2 where id=999 and revision=1 returning id',
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      () => db.query('update public.cms_campaigns set revision=4 where id=999'),
      /revision/,
    );
    for (const patch of [
      { goal: 0 },
      { raised: -1 },
      { supporters: 0.5 },
      { image: 'javascript:alert(1)' },
      { name: { fr: 'Seul FR' } },
    ])
      await assert.rejects(
        () =>
          db.query(
            'insert into public.cms_campaigns (id,content) values ($1,$2)',
            [998, { ...content, ...patch }],
          ),
        /check constraint/,
      );
    const { id: projectId, ...projectContent } = PROJECT_CALLS[0];
    await assert.rejects(
      () =>
        db.query(
          'insert into public.cms_project_calls (id,content) values ($1,$2)',
          [998, { ...projectContent, conditions: [] }],
        ),
      /check constraint/,
    );
    await db.query(
      'insert into public.cms_project_calls (id,content) values ($1,$2)',
      [999, projectContent],
    );
    await db.query(
      "update public.cms_project_calls set content=jsonb_set(content,'{budget}','42000'),revision=2 where id=999 and revision=1",
    );
    await db.query(
      'delete from public.cms_project_calls where id=999 and revision=2',
    );
    await db.query(
      'delete from public.cms_campaigns where id=999 and revision=2',
    );
    const audit = (
      await db.query(
        'select operation,actor_id,old_row,new_row from public.cms_audit_log where content_id=999 order by id',
      )
    ).rows;
    assert.deepEqual(
      audit.map((row) => row.operation),
      ['INSERT', 'UPDATE', 'INSERT', 'UPDATE', 'DELETE', 'DELETE'],
    );
    assert.ok(audit.every((row) => row.actor_id === sub));
    assert.equal(audit[1].old_row.content.raised, content.raised);
    assert.equal(audit[1].new_row.content.raised, 999);
    await assert.rejects(
      () => db.exec('delete from public.cms_audit_log'),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test('le connecteur distant utilise les versions et ne se replie jamais sur le catalogue local', async () => {
  const source = await readFile(
    new URL('../src/lib/contentRepository.ts', import.meta.url),
    'utf8',
  );
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  for (const dep of ['campaigns', 'projects', 'contentValidation'])
    js = js.replaceAll(`'./${dep}'`, JSON.stringify(await moduleUrl(dep)));
  const backend = `data:text/javascript;base64,${Buffer.from("export const CONTENT_MODE='supabase'; export const getBackendClient=()=>globalThis.cmsBackendFake;").toString('base64')}`;
  js = js.replaceAll("'./backend'", JSON.stringify(backend));
  const remote = await import(
    `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`
  );
  const queue = [],
    calls = [];
  let events = 0;
  globalThis.window = {
    dispatchEvent: () => {
      events++;
    },
  };
  globalThis.cmsBackendFake = {
    from(table) {
      const log = [['from', table]];
      calls.push(log);
      const query = {};
      for (const method of [
        'select',
        'order',
        'insert',
        'update',
        'delete',
        'eq',
      ])
        query[method] = (...args) => {
          log.push([method, ...args]);
          return query;
        };
      query.then = (resolve, reject) =>
        Promise.resolve(queue.shift()).then(resolve, reject);
      return query;
    },
  };
  try {
    queue.push({ data: [], error: null }, { data: [], error: null });
    assert.deepEqual(await remote.loadCatalogue(), {
      campaigns: [],
      project_calls: [],
    });
    queue.push(
      { data: null, error: { message: 'offline' } },
      { data: [], error: null },
    );
    await assert.rejects(() => remote.loadCatalogue(), /Chargement/);
    const item = CAMPAIGNS[0];
    queue.push({ data: [{ id: item.id }], error: null });
    await remote.saveContent('campaigns', item, 2);
    const save = calls.at(-1);
    assert.deepEqual(
      save.find((op) => op[0] === 'eq' && op[1] === 'revision'),
      ['eq', 'revision', 2],
    );
    const payload = save.find((op) => op[0] === 'update')[1];
    assert.equal(payload.revision, 3);
    assert.equal('id' in payload.content, false);
    queue.push({ data: [], error: null });
    await assert.rejects(
      () => remote.saveContent('campaigns', item, 2),
      /changé/,
    );
    queue.push({ data: null, error: { message: 'RLS' } });
    await assert.rejects(
      () => remote.saveContent('campaigns', item, null),
      /refusé/,
    );
    queue.push({ data: [], error: null });
    await assert.rejects(
      () => remote.deleteContent('campaigns', item.id, 2),
      /changé/,
    );
    queue.push({ data: [{ id: item.id }], error: null });
    await remote.deleteContent('campaigns', item.id, 3);
    assert.equal(events, 2);
    assert.equal(queue.length, 0);
  } finally {
    delete globalThis.window;
    delete globalThis.cmsBackendFake;
  }
});

test('un export local peut produire un seed validé sans écraser le seed du dépôt', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'asm-catalogue-'));
  try {
    const input = join(directory, 'export.json'),
      output = join(directory, 'import.sql');
    const item = {
      ...CAMPAIGNS[0],
      name: { ...CAMPAIGNS[0].name, fr: "L'entraide de demain" },
    };
    await writeFile(
      input,
      JSON.stringify({
        schemaVersion: 1,
        campaigns: [{ item, revision: 4 }],
        project_calls: [],
      }),
    );
    const run = () =>
      spawnSync(
        process.execPath,
        [
          'scripts/generate-content-seed.mjs',
          '--input',
          input,
          '--output',
          output,
        ],
        { encoding: 'utf8' },
      );
    assert.equal(run().status, 0);
    const sql = await readFile(output, 'utf8');
    assert.match(sql, /L''entraide de demain/);
    assert.match(sql, /ON CONFLICT \(id\) DO NOTHING/);
    await writeFile(
      input,
      JSON.stringify({
        schemaVersion: 1,
        campaigns: [{ item: { ...item, goal: -1 }, revision: 1 }],
        project_calls: [],
      }),
    );
    assert.notEqual(run().status, 0);
    assert.equal(await readFile(output, 'utf8'), sql);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
