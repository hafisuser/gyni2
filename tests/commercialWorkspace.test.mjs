import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';
async function moduleFor(mode) {
  const backend =
    'data:text/javascript;base64,' +
    Buffer.from(
      `export const CONTENT_MODE='${mode}';export const getBackendClient=()=>globalThis.commercialRemoteFake;`,
    ).toString('base64');
  const source = await readFile(
    new URL('../src/lib/commercialWorkspace.ts', import.meta.url),
    'utf8',
  );
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  js = js.replaceAll("'./backend'", JSON.stringify(backend));
  return import(
    'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
  );
}
const crm = await moduleFor('local');
const user = {
  id: 'commercial-a',
  name: 'David',
  space: 'commercial',
  email: 'david@example.org',
  role: 'Commercial',
};
const other = { ...user, id: 'commercial-b' };

test('fiches commerciales : validation, dates réelles et montant non comptable', () => {
  const contact = {
    ...crm.newCommercialContact(user.id),
    organization: 'Entreprise test',
  };
  assert.doesNotThrow(() => crm.validateCommercialContact(contact));
  for (const patch of [
    { organization: ' ' },
    { email: 'wrong' },
    { amount: -1 },
    { amount: 0.001 },
    { amount: Infinity },
    { stage: 'fake' },
    { notes: 'a'.repeat(4001) },
    { next_followup: '2026-02-30' },
    { signed_on: '2026-12-01' },
    { stage: 'signed', signed_on: null },
    { revision: 0 },
  ])
    assert.throws(() =>
      crm.validateCommercialContact({ ...contact, ...patch }),
    );
  assert.equal(crm.validDay('2024-02-29'), true);
  assert.equal(crm.validDay('2025-02-29'), false);
  assert.equal(crm.validDay('0000-01-01'), false);
  assert.throws(() =>
    crm.validateCommercialGoal({
      owner_id: user.id,
      month: '2026-12-02',
      amount: 100,
      revision: 1,
    }),
  );
  const contacts = [
    { ...contact, id: 'open', amount: 100, next_followup: '2026-12-01' },
    {
      ...contact,
      id: 'signed',
      stage: 'signed',
      signed_on: '2026-12-01',
      amount: 300,
    },
    {
      ...contact,
      id: 'old',
      stage: 'signed',
      signed_on: '2025-01-01',
      amount: 50,
    },
    {
      ...contact,
      id: 'lost',
      stage: 'lost',
      amount: 999,
      next_followup: '2026-11-01',
    },
  ];
  assert.deepEqual(
    crm.commercialSummary(contacts, '2026-12-01', '2026-12-01'),
    {
      count: 4,
      signedCount: 2,
      openCount: 1,
      pipeline: 100,
      signed: 350,
      signedMonth: 300,
      due: 1,
    },
  );
  const csv = crm.commercialContactsCsv([
    { ...contact, organization: '=SUM(1)', notes: 'Ne pas exporter les notes' },
  ]);
  assert.equal(csv[0], '\uFEFF');
  assert.ok(csv.includes("'=SUM(1)"));
  assert.equal(csv.includes('Ne pas exporter'), false);
});

test('CRM local : CRUD privé, versions concurrentes, objectifs par mois et erreurs sans faux succès', async () => {
  const values = new Map();
  let events = 0;
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.window = {
    dispatchEvent: () => {
      events++;
    },
  };
  try {
    assert.deepEqual(await crm.loadCommercialWorkspace(user), {
      contacts: [],
      goals: [],
    });
    const contact = {
      ...crm.newCommercialContact(user.id),
      organization: 'Partenaire A',
      amount: 250,
    };
    await crm.saveCommercialContact(user, contact, null);
    assert.equal((await crm.loadCommercialWorkspace(other)).contacts.length, 0);
    await assert.rejects(
      () => crm.saveCommercialContact(user, contact, null),
      /changé/,
    );
    await crm.saveCommercialContact(
      user,
      { ...contact, stage: 'negotiation' },
      1,
    );
    await assert.rejects(
      () => crm.saveCommercialContact(user, contact, 1),
      /changé/,
    );
    await assert.rejects(
      () => crm.deleteCommercialContact(other, contact.id, 2),
      /changé/,
    );
    await assert.rejects(
      () => crm.saveCommercialContact(other, contact, 2),
      /propres contacts/,
    );
    await crm.saveCommercialGoal(user, '2026-12-01', 1000, null);
    await assert.rejects(
      () => crm.saveCommercialGoal(user, '2026-12-01', 1200, null),
      /changé/,
    );
    await crm.saveCommercialGoal(user, '2026-12-01', 1500, 1);
    await crm.saveCommercialGoal(user, '2027-01-01', 2000, null);
    const snapshot = await crm.loadCommercialWorkspace(user);
    assert.equal(snapshot.goals.length, 2);
    assert.equal(snapshot.goals[0].amount, 1500);
    assert.equal((await crm.loadCommercialWorkspace(other)).goals.length, 0);
    await assert.rejects(
      () => crm.deleteCommercialContact(user, contact.id, 1),
      /changé/,
    );
    await crm.deleteCommercialContact(user, contact.id, 2);
    assert.equal((await crm.loadCommercialWorkspace(user)).contacts.length, 0);
    assert.equal(events, 6);
    const prior = events;
    globalThis.localStorage.setItem = () => {
      throw new Error('Quota plein');
    };
    await assert.rejects(
      () => crm.saveCommercialContact(user, contact, null),
      /Quota plein/,
    );
    assert.equal(events, prior);
    values.set(crm.COMMERCIAL_KEY, 'broken');
    await assert.rejects(() => crm.loadCommercialWorkspace(user));
    await assert.rejects(
      () => crm.loadCommercialWorkspace({ ...user, space: 'participant' }),
      /réservé/,
    );
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
});

test('CRM distant : requêtes privées paginées, versions et aucun repli local', async () => {
  const remote = await moduleFor('supabase');
  const queues = new Map(),
    calls = [];
  let events = 0;
  const queue = (table, ...values) =>
    queues.set(table, [...(queues.get(table) ?? []), ...values]);
  globalThis.localStorage = {
    getItem: () => {
      throw new Error('Pas de repli local');
    },
  };
  globalThis.window = {
    dispatchEvent: () => {
      events++;
    },
  };
  globalThis.commercialRemoteFake = {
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
        'update',
        'delete',
      ])
        query[method] = (...args) => {
          log.push([method, ...args]);
          return query;
        };
      query.then = (resolve, reject) =>
        Promise.resolve(queues.get(table)?.shift()).then(resolve, reject);
      return query;
    },
  };
  try {
    const contact = {
      ...remote.newCommercialContact(user.id),
      organization: 'Test',
      amount: 100,
    };
    queue(
      'commercial_contacts',
      {
        data: Array.from({ length: 500 }, () => ({
          ...contact,
          amount: '100.00',
        })),
        error: null,
      },
      { data: [], error: null },
    );
    queue('commercial_goals', { data: [], error: null });
    const data = await remote.loadCommercialWorkspace(user);
    assert.equal(data.contacts.length, 500);
    assert.equal(data.contacts[0].amount, 100);
    assert.ok(
      calls.every((log) =>
        log.some(
          (op) => op[0] === 'eq' && op[1] === 'owner_id' && op[2] === user.id,
        ),
      ),
    );
    queue('commercial_contacts', { data: [{ id: contact.id }], error: null });
    await remote.saveCommercialContact(user, contact, 1);
    const write = calls.at(-1);
    assert.ok(
      write.some((op) => op[0] === 'eq' && op[1] === 'revision' && op[2] === 1),
    );
    assert.equal(write.find((op) => op[0] === 'update')[1].revision, 2);
    assert.equal(
      'owner_id' in write.find((op) => op[0] === 'update')[1],
      false,
    );
    queue('commercial_contacts', { data: [], error: null });
    await assert.rejects(
      () => remote.saveCommercialContact(user, contact, 1),
      /changé/,
    );
    queue('commercial_contacts', { data: null, error: { message: 'RLS' } });
    await assert.rejects(
      () => remote.deleteCommercialContact(user, contact.id, 1),
      /refusée/,
    );
    queue('commercial_goals', { data: [{ month: '2026-12-01' }], error: null });
    await remote.saveCommercialGoal(user, '2026-12-01', 1500, 1);
    assert.equal(calls.at(-1).find((op) => op[0] === 'update')[1].revision, 2);
    queue('commercial_contacts', { data: null, error: { message: 'offline' } });
    queue('commercial_goals', { data: [], error: null });
    await assert.rejects(
      () => remote.loadCommercialWorkspace(user),
      /impossible/,
    );
    assert.equal(events, 2);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
    delete globalThis.commercialRemoteFake;
  }
});
