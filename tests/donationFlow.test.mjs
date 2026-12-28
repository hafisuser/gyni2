import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';
const source = await readFile(new URL('../src/lib/donationFlow.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { donationAmount } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('le montant prédéfini ou personnalisé est validé sans perte de centimes', () => {
  assert.equal(donationAmount(false, '', 100), 100);
  assert.equal(donationAmount(true, '0.29', 100), 0.29);
  assert.equal(donationAmount(true, '150.50', 20), 150.5);
  for (const invalid of ['', '0', '-2', '1.001', '1e3', '1000000001']) assert.equal(donationAmount(true, invalid, 100), null);
});

test('les boutons conduisent au formulaire et reprennent les informations saisies', async () => {
  const home = await readFile(new URL('../src/components/giniya/Donation.tsx', import.meta.url), 'utf8');
  const header = await readFile(new URL('../src/components/giniya/Header.tsx', import.meta.url), 'utf8');
  const modal = await readFile(new URL('../src/components/campaigns/SupportModal.tsx', import.meta.url), 'utf8');
  assert.match(home, /setSupportValues\(\{\s*name: formName\.trim\(\),\s*email: formEmail\.trim\(\),\s*amount,\s*frequency:/);
  assert.match(home, /<SupportModal initialValues=\{supportValues\}/);
  assert.doesNotMatch(home, /createDonorAccount\(/);
  assert.match(header, /getElementById\('donate'\)\?\.scrollIntoView/);
  assert.match(modal, /initialValues\?\.amount/);
  assert.match(modal, /initialValues\?\.frequency/);
  assert.match(modal, /support\.chooseCampaign/);
  assert.match(modal, /if \(!selectedCampaign\) return setError/);
});
