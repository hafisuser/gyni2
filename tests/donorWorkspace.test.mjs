import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

async function modules(mode) {
  const backend =
    'data:text/javascript;base64,' +
    Buffer.from(
      `export const CONTENT_MODE='${mode}';export const getBackendClient=()=>globalThis.donorRemoteFake;`,
    ).toString('base64');
  const load = async (name, dependencies) => {
    const source = await readFile(
      new URL(`../src/lib/${name}.ts`, import.meta.url),
      'utf8',
    );
    let js = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    for (const [name, url] of Object.entries(dependencies))
      js = js.replaceAll(`'./${name}'`, JSON.stringify(url));
    return 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
  };
  const donationUrl = await load('donations', { backend });
  const donorUrl = await load('donorWorkspace', {
    backend,
    donations: donationUrl,
  });
  const memberUrl = await load('memberWorkspace', { backend });
  return {
    donations: await import(donationUrl),
    donor: await import(donorUrl),
    member: await import(memberUrl),
  };
}
const { donor, donations, member } = await modules('local');
const user = {
  id: 'donor-a',
  name: 'Sophie',
  email: 'sophie@example.org',
  space: 'donateur',
  role: 'Donatrice',
};
const other = {
  ...user,
  id: 'donor-b',
  name: 'Autre',
  email: 'autre@example.org',
};
const draft = {
  campaignId: 1,
  campaignName: 'Campagne A',
  amount: 25,
  frequency: 'oneTime',
  method: 'card',
  email: user.email,
  userId: user.id,
};

test('dons locaux : isolation stricte, rattachement ancien, arrondis, erreurs et synchronisation', async () => {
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
    const a = donations.addDonation({ ...draft, amount: 25.129 });
    assert.equal(a.amount, 25.13);
    const b = donations.addDonation({ ...draft, userId: other.id }); // même email mais déjà rattaché à un autre compte
    assert.notEqual(a.id, b.id);
    assert.equal(donations.getDonationsByUser(user.id, user.email).length, 1);
    const guest = donations.addDonation({ ...draft, userId: '' });
    assert.equal(donations.getDonationsByUser(user.id, user.email).length, 2);
    donations.linkDonationsToUser(user.email, user.id);
    assert.equal(
      donations.getDonationsByUser(user.id).find((row) => row.id === guest.id)
        .userId,
      user.id,
    );
    assert.equal(
      (await donor.loadDonorEntries(user)).every(
        (entry) => entry.status === 'simulation',
      ),
      true,
    );
    assert.equal(donations.getDonationsByUser('', undefined).length, 0);
    for (const amount of [-1, 0, NaN, Infinity, 0.001, 1000000001])
      assert.throws(
        () => donations.addDonation({ ...draft, amount }),
        /invalides/,
      );
    assert.equal(events, 4);
    const old = events;
    globalThis.localStorage.setItem = () => {
      throw new Error('Quota plein');
    };
    assert.throws(() => donations.addDonation(draft), /Quota plein/);
    assert.equal(events, old);
    values.set(donations.DONATIONS_STORAGE_KEY, 'bad json');
    await assert.rejects(() => donor.loadDonorEntries(user));
    values.set(
      donations.DONATIONS_STORAGE_KEY,
      JSON.stringify([{ ...a, amount: -1 }]),
    );
    await assert.rejects(() => donor.loadDonorEntries(user), /illisible/);
    await assert.rejects(
      () => donor.loadDonorEntries({ ...user, space: 'participant' }),
      /réservé/,
    );
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
});

test('filtres, vrais totaux et exports sans fausse preuve ni formule de tableur', () => {
  const sample = {
    ...draft,
    id: 'don-test',
    createdAt: '2026-12-01T10:00:00Z',
    status: 'simulation',
  };
  const entries = [
    sample,
    {
      ...sample,
      id: 'monthly',
      campaignId: 2,
      campaignName: 'Autre collecte',
      amount: 10,
      frequency: 'monthly',
      createdAt: '2025-01-03T00:00:00Z',
    },
    { ...sample, id: 'pending', amount: 99, status: 'pending' },
    { ...sample, id: 'refunded', amount: 200, status: 'refunded' },
    { ...sample, id: 'confirmed', amount: 5, status: 'confirmed' },
  ];
  const summary = donor.donorSummary(entries, new Date('2026-12-01T12:00:00Z'));
  assert.equal(summary.total, 40);
  assert.equal(summary.thisMonth, 30);
  assert.equal(summary.campaignCount, 2);
  assert.equal(summary.recordCount, 5);
  assert.equal(
    donor.filterDonorEntries(entries, {
      year: '2025',
      frequency: 'monthly',
      search: 'autre',
    }).length,
    1,
  );
  assert.equal(
    donor.filterDonorEntries(entries, {
      year: 'all',
      frequency: 'oneTime',
      search: 'monthly',
    }).length,
    0,
  );
  const csv = donor.donorEntriesCsv([
    { ...sample, campaignName: '=HYPERLINK("evil";"x")' },
  ]);
  assert.equal(csv[0], '\uFEFF');
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('""evil""'));
  assert.ok(csv.includes('Simulation locale'));
  assert.ok(csv.includes('25,00'));
  for (const value of ['=1+1', '+cmd', '-cmd', '@SUM(1)', '  =cmd', '\t=cmd'])
    assert.ok(donor.csvCell(value).startsWith('"\''));
  assert.equal(donor.csvCell('Campagne "A"; test'), '"Campagne ""A""; test"');
  const recap = donor.donorEntrySummary(sample);
  assert.match(recap, /n’est pas un reçu fiscal/);
  assert.match(recap, /Aucun paiement réel/);
  assert.match(recap, /prélèvement récurrent/);
});

test('le donateur échange avec l’admin et reçoit ses notifications sans exposer les autres comptes', async () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.window = { dispatchEvent: () => {} };
  try {
    await member.sendMemberMessage(user, 'Question sur mon don');
    const messages = (await member.loadMemberWorkspace(user)).messages;
    assert.equal(messages[0].sender_role, 'donateur');
    assert.equal((await member.loadMemberWorkspace(other)).messages.length, 0);
    const admin = { ...user, id: 'admin', space: 'admin', name: 'Admin' };
    await member.sendMemberMessage(admin, 'Réponse pour Sophie', {
      id: user.id,
      name: user.name,
    });
    const data = await member.loadMemberWorkspace(user);
    assert.equal(data.notifications.length, 1);
    await member.markMemberNotificationsRead(user, [data.notifications[0].id]);
    assert.equal(
      member.unreadNotifications(
        (await member.loadMemberWorkspace(user)).notifications,
      ),
      0,
    );
    assert.equal(
      (await member.loadMemberWorkspace(other)).notifications.length,
      0,
    );
    await member.saveMemberAvatar(user, null);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

test('registre distant : lecture par compte paginée, décodage, aucune écriture de paiement ni repli local', async () => {
  const remote = await modules('supabase');
  const calls = [],
    responses = [];
  globalThis.localStorage = {
    getItem: () => {
      throw new Error('Ne pas lire local');
    },
  };
  globalThis.donorRemoteFake = {
    from(table) {
      assert.equal(table, 'donor_donations');
      const log = [];
      calls.push(log);
      const query = {};
      for (const method of ['select', 'eq', 'order', 'range'])
        query[method] = (...args) => {
          log.push([method, ...args]);
          return query;
        };
      query.then = (resolve, reject) =>
        Promise.resolve(responses.shift()).then(resolve, reject);
      return query;
    },
  };
  try {
    const row = {
      id: 'remote',
      user_id: user.id,
      email: user.email,
      campaign_id: 1,
      campaign_name: 'Campagne',
      amount: '35.50',
      frequency: 'oneTime',
      method: 'card',
      created_at: '2026-12-01T00:00:00Z',
      status: 'confirmed',
    };
    responses.push(
      { data: Array.from({ length: 500 }, () => row), error: null },
      { data: [{ ...row, id: '501' }], error: null },
    );
    const records = await remote.donor.loadDonorEntries(user);
    assert.equal(records.length, 501);
    assert.equal(records[0].amount, 35.5);
    assert.ok(
      calls.every((log) =>
        log.some(
          (op) => op[0] === 'eq' && op[1] === 'user_id' && op[2] === user.id,
        ),
      ),
    );
    assert.deepEqual(calls[1].at(-1), ['range', 500, 999]);
    responses.push({ data: [], error: null });
    assert.deepEqual(await remote.donor.loadDonorEntries(user), []);
    responses.push({ data: null, error: { message: 'offline' } });
    await assert.rejects(
      () => remote.donor.loadDonorEntries(user),
      /Impossible/,
    );
    responses.push({ data: [{ ...row, amount: 'bad' }], error: null });
    await assert.rejects(() => remote.donor.loadDonorEntries(user), /invalide/);
    assert.throws(
      () => remote.donations.addDonation(draft),
      /paiement réel reste à raccorder/,
    );
  } finally {
    delete globalThis.localStorage;
    delete globalThis.donorRemoteFake;
  }
});
