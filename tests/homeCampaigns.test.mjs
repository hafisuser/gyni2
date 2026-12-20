import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/campaigns.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { CAMPAIGNS, selectHomeCampaigns, campaignForCard } = await import(
  `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`
);

test('accueil : les trois campagnes demandées dans le bon ordre', () => {
  const records = CAMPAIGNS.map((item) => ({ item, revision: 1 })).reverse();
  const selected = selectHomeCampaigns(records);
  assert.deepEqual(selected.map(({ item }) => item.name.fr), [
    "CAGNOTTE D'URGENCE — QUINTO",
    'SOLIDARITÉ INTERNATIONALE',
    'SOUTIEN MATÉRIEL ET ALIMENTAIRE',
  ]);
  assert.deepEqual(selected.map(({ item }) => item.id), [5, 10, 9]);
});

test('accueil : utilise le catalogue actualisé sans rétablir les campagnes absentes', () => {
  const updated = { ...CAMPAIGNS.find(({ id }) => id === 10), raised: 42 };
  const records = [{ item: updated, revision: 7 }];
  assert.deepEqual(selectHomeCampaigns(records), records);
  assert.deepEqual(selectHomeCampaigns([]), []);
});


test('le bouton conserve la campagne réelle du catalogue, même après modification', () => {
  const updated = { ...CAMPAIGNS.find(({ id }) => id === 5), raised: 7200 };
  const records = [{ item: updated, revision: 9 }];
  assert.equal(campaignForCard(records, 'campaign-5'), updated);
  assert.equal(campaignForCard(records, 'campaign-10'), undefined);
  assert.equal(campaignForCard(records, 'campaign-5-extra'), undefined);
});

test('les boutons des deux listes ouvrent le formulaire, sans créer de compte silencieusement', async () => {
  for (const path of ['../src/components/giniya/Campaigns.tsx', '../src/pages/AllCampaignsPage.tsx']) {
    const component = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(component, /campaignForCard\(campaigns, modalState\.campaign\.id\)/);
    assert.match(component, /setSupportCampaign\(campaign\)/);
    assert.match(component, /<SupportModal campaign=\{supportCampaign\}/);
    assert.doesNotMatch(component, /createDonorAccount/);
  }
  const modal = await readFile(new URL('../src/components/campaigns/SupportModal.tsx', import.meta.url), 'utf8');
  assert.match(modal, /CONTENT_MODE === 'local' && config\.bankTransfer\.enabled/);
  assert.match(modal, /support\.paymentUnavailable/);
});
