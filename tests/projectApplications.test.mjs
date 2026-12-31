import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { webcrypto } from 'node:crypto';
import { IDBFactory } from 'fake-indexeddb';
import ts from 'typescript';

async function moduleUrl(path, imports = {}) {
  const source = await readFile(
    new URL(`../src/lib/${path}.ts`, import.meta.url),
    'utf8',
  );
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  for (const [specifier, url] of Object.entries(imports))
    outputText = outputText
      .replaceAll(`'${specifier}'`, JSON.stringify(url))
      .replaceAll(`"${specifier}"`, JSON.stringify(url));
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
}
const formUrl = await moduleUrl('projectApplicationForm');
const form = await import(formUrl);
const { PROJECT_CALLS } = await import(await moduleUrl('projects'));
const storage = await import(
  await moduleUrl('projectApplications', {
    './projectApplicationForm': formUrl,
  })
);
const accounts = await import(await moduleUrl('applicantAccounts'));
const preview = await import(
  await moduleUrl('projectApplicationPreview', {
    './projectApplicationForm': formUrl,
  })
);
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const localValues = new Map();
globalThis.localStorage = {
  getItem: (key) => localValues.get(key) ?? null,
  setItem: (key, value) => localValues.set(key, value),
};
globalThis.indexedDB = new IDBFactory();
globalThis.window = new EventTarget();

const user = {
  id: 'test-participant',
  name: 'Compte de test',
  email: 'test@example.org',
  space: 'participant',
  role: 'Participant',
};
const longText =
  'Description fictive du projet et de ses actions pour la démonstration du formulaire. '.repeat(
    3,
  );
const validFields = {
  ...form.EMPTY_APPLICATION,
  title: 'Projet de démonstration',
  country: 'Bénin',
  city: 'Cotonou',
  startDate: '2027-01-01',
  endDate: '2028-01-01',
  summary: longText,
  fullName: user.name,
  email: user.email,
  phone: '+229 0100000000',
  address: 'Adresse de test uniquement',
  participantCountry: 'Bénin',
  organizationType: 'consortium',
  organizationName: 'Consortium de démonstration',
  registrationNumber: 'DEMO-000',
  position: 'Responsable de test',
  experience: longText,
  objectives: longText,
  beneficiaries: longText,
  activities: longText,
  expectedResults: longText,
  totalBudget: '500000',
  requestedAmount: '400000',
  cofunding: '100000',
  partners: longText,
  sustainability: longText,
  timeline: longText,
  truthful: true,
  authorized: true,
  compliant: true,
  fundingAcknowledged: true,
  localConsent: true,
  signature: user.name,
  signaturePlace: 'Cotonou',
};
const attachment = (kind) => ({
  id: crypto.randomUUID(),
  kind,
  file: new File(
    ['%PDF-1.7\nDocument de test sans données personnelles.'],
    `${kind}.pdf`,
    { type: 'application/pdf' },
  ),
});
const validAttachments = ['description', 'budget', 'registration'].map(
  attachment,
);

test('les six étapes sont obligatoires et un dossier valide est accepté pour les onze appels', () => {
  assert.equal(form.APPLICATION_STEPS.length, 6);
  for (let step = 0; step < 6; step++) {
    assert.ok(
      Object.keys(
        form.validateApplicationStep(
          step,
          form.EMPTY_APPLICATION,
          [],
          PROJECT_CALLS[0],
        ),
      ).length,
    );
    for (const project of PROJECT_CALLS)
      assert.deepEqual(
        form.validateApplicationStep(
          step,
          validFields,
          validAttachments,
          project,
        ),
        {},
        `Programme ${project.id}, étape ${step}`,
      );
  }
});

test('validation des dates, des coordonnées et des budgets incohérents', () => {
  assert.ok(
    form.validateApplicationStep(
      0,
      { ...validFields, startDate: '2028-01-01', endDate: '2027-01-01' },
      [],
      PROJECT_CALLS[0],
    ).endDate,
  );
  assert.ok(
    form.validateApplicationStep(
      0,
      { ...validFields, startDate: '2027-02-30' },
      [],
      PROJECT_CALLS[0],
    ).startDate,
  );
  assert.ok(
    form.validateApplicationStep(
      1,
      { ...validFields, email: 'invalide', phone: 'abc' },
      [],
      PROJECT_CALLS[0],
    ).email,
  );
  for (const amount of ['-1', 'Infinity', 'abc', '0'])
    assert.ok(
      form.validateApplicationStep(
        3,
        { ...validFields, requestedAmount: amount },
        [],
        PROJECT_CALLS[0],
      ).requestedAmount,
    );
  assert.ok(
    form.validateApplicationStep(
      3,
      { ...validFields, requestedAmount: '600001' },
      [],
      PROJECT_CALLS[0],
    ).requestedAmount,
  );
  assert.ok(
    form.validateApplicationStep(
      3,
      { ...validFields, cofunding: '200000' },
      [],
      PROJECT_CALLS[0],
    ).cofunding,
  );
});

test('pièces conditionnelles, consortium Novae et déclarations', () => {
  const individual = {
    ...validFields,
    organizationType: 'individual',
    organizationName: '',
    registrationNumber: '',
  };
  assert.deepEqual(
    form.validateApplicationStep(2, individual, [], PROJECT_CALLS[0]),
    {},
  );
  assert.deepEqual(
    form.validateApplicationStep(
      4,
      individual,
      validAttachments.slice(0, 2),
      PROJECT_CALLS[0],
    ),
    {},
  );
  assert.ok(
    form.validateApplicationStep(
      4,
      validFields,
      validAttachments.slice(0, 2),
      PROJECT_CALLS[0],
    ).registration,
  );
  assert.ok(
    form.validateApplicationStep(2, individual, [], PROJECT_CALLS[10])
      .organizationType,
  );
  assert.ok(
    form.validateApplicationStep(
      3,
      { ...validFields, partners: '' },
      [],
      PROJECT_CALLS[10],
    ).partners,
  );
  assert.ok(
    form.validateApplicationStep(
      5,
      { ...validFields, localConsent: false },
      [],
      PROJECT_CALLS[0],
    ).localConsent,
  );
});

test('contrôle des tailles, formats et signatures des pièces jointes', async () => {
  assert.ok(
    form.validateAttachment({
      name: 'test.exe',
      type: 'application/octet-stream',
      size: 12,
    }),
  );
  assert.ok(
    form.validateAttachment({
      name: 'test.pdf',
      type: 'application/pdf',
      size: 0,
    }),
  );
  assert.ok(
    form.validateAttachment({
      name: 'test.pdf',
      type: 'application/pdf',
      size: form.MAX_FILE_SIZE + 1,
    }),
  );
  assert.ok(
    form.validateAttachment({ name: 'test.pdf', type: 'text/html', size: 50 }),
  );
  assert.ok(
    await form.validateAttachmentContent(
      new File(['<html>faux pdf</html>'], 'fake.pdf', {
        type: 'application/pdf',
      }),
    ),
  );
  assert.equal(
    await form.validateAttachmentContent(validAttachments[0].file),
    null,
  );
  assert.ok(
    form.validateApplicationStep(
      4,
      validFields,
      Array.from({ length: 7 }, () => attachment('supporting')),
      PROJECT_CALLS[0],
    ).attachments,
  );
});

test('IndexedDB conserve les réponses et le contenu binaire, isole les comptes et permet la suppression', async () => {
  const saved = await storage.saveLocalProjectApplication({
    id: 'test-dossier',
    user,
    project: PROJECT_CALLS[0],
    fields: validFields,
    attachments: validAttachments,
  });
  assert.equal(saved.status, 'stored_locally');
  assert.equal(
    (await storage.getLocalProjectApplication(saved.id, user.id)).id,
    saved.id,
  );
  assert.equal(
    await storage.getLocalProjectApplication(saved.id, 'autre-compte'),
    null,
  );
  assert.equal(
    await storage.getLocalProjectApplication('dossier-absent', user.id),
    null,
  );
  assert.equal(
    (await storage.listLocalProjectApplications('autre-compte')).length,
    0,
  );
  const [restored] = await storage.listLocalProjectApplications(user.id);
  assert.equal(restored.fields.title, validFields.title);
  assert.equal(
    await restored.attachments[0].file.text(),
    await validAttachments[0].file.text(),
  );
  await assert.rejects(
    storage.deleteLocalProjectApplication(saved.id, 'autre-compte'),
  );
  assert.equal((await storage.listLocalProjectApplications(user.id)).length, 1);
  await assert.rejects(
    storage.saveLocalProjectApplication({
      id: 'test-sans-consentement',
      user,
      project: PROJECT_CALLS[0],
      fields: { ...validFields, localConsent: false },
      attachments: validAttachments,
    }),
  );
  await assert.rejects(
    storage.saveLocalProjectApplication({
      id: 'test-mauvais-profil',
      user: { ...user, space: 'donateur' },
      project: PROJECT_CALLS[0],
      fields: validFields,
      attachments: validAttachments,
    }),
  );
  await storage.deleteLocalProjectApplication(saved.id, user.id);
  assert.equal((await storage.listLocalProjectApplications(user.id)).length, 0);
});

test('un échec de stockage ne renvoie pas de succès', async () => {
  const oldIndexedDB = globalThis.indexedDB;
  globalThis.indexedDB = undefined;
  try {
    await assert.rejects(
      storage.saveLocalProjectApplication({
        id: 'test-stockage-indisponible',
        user,
        project: PROJECT_CALLS[0],
        fields: validFields,
        attachments: validAttachments,
      }),
      /indisponible/,
    );
  } finally {
    globalThis.indexedDB = oldIndexedDB;
  }
});

test('les nouveaux comptes se reconnectent sans stocker le mot de passe en clair', async () => {
  const password = 'MotDePasse-Demo-2027';
  const created = await accounts.createLocalApplicant({
    name: 'Compte de test',
    email: 'candidat@example.org',
    password,
    profile: 'soumissionnaire',
  });
  assert.equal(created.space, 'participant');
  assert.equal(created.role, 'Soumissionnaire');
  assert.ok(![...localValues.values()].join('').includes(password));
  assert.equal(
    (
      await accounts.authenticateLocalApplicant(
        'CANDIDAT@example.org',
        password,
      )
    ).id,
    created.id,
  );
  await assert.rejects(
    accounts.authenticateLocalApplicant(
      'candidat@example.org',
      'mauvais mot de passe',
    ),
  );
  await assert.rejects(
    accounts.createLocalApplicant({
      name: 'Doublon',
      email: 'candidat@example.org',
      password,
      profile: 'participant',
    }),
  );
  assert.equal(
    await accounts.authenticateLocalApplicant('absent@example.org', password),
    null,
  );
});

test('l’aperçu reprend toutes les réponses sans tronquer les textes et traduit les choix', () => {
  const application = {
    id: 'ASM-test-apercu',
    userId: user.id,
    programId: 1,
    programTitle: PROJECT_CALLS[0].title,
    createdAt: '2027-01-01T12:00:00Z',
    status: 'stored_locally',
    fields: validFields,
    attachments: validAttachments,
  };
  const sections = preview.getApplicationPreviewSections(application);
  assert.equal(sections.length, 4);
  const answers = sections.flatMap((section) => section.fields);
  const answer = (key) => answers.find((field) => field.key === key)?.value;
  assert.equal(answer('summary'), longText);
  assert.equal(answer('activities'), longText);
  assert.equal(answer('organizationType'), 'Consortium / groupement');
  assert.equal(answer('acronym'), 'Non renseigné');
  assert.equal(answer('email'), user.email);
  assert.equal(answer('partners'), longText);
  assert.equal(
    preview.formatApplicationAmount('1234.56').replace(/\s/g, ' '),
    '1 234,56 €',
  );
  assert.equal(preview.formatApplicationDate('2027-01-01'), '01 janvier 2027');
  assert.equal(
    preview.applicationPreviewPath('identifiant/avec?caractères'),
    '/participant/candidatures/identifiant%2Favec%3Fcaract%C3%A8res',
  );
});

test('l’e-mail préparé vise le contact ASM et demande de joindre manuellement PDF et justificatifs', () => {
  const application = {
    id: 'ASM-test-email',
    programId: 1,
    programTitle: PROJECT_CALLS[0].title,
    fields: { ...validFields, title: 'Projet & solidarité\r\nObjet: Test' },
    attachments: validAttachments,
  };
  const link = new URL(preview.buildApplicationEmailUrl(application));
  assert.equal(link.protocol, 'mailto:');
  assert.equal(link.pathname, preview.ASM_APPLICATION_EMAIL);
  assert.ok(!/[\r\n]/.test(link.searchParams.get('subject')));
  const body = link.searchParams.get('body');
  assert.ok(body.includes(application.id));
  assert.ok(body.includes(application.programTitle));
  assert.ok(body.includes('à joindre manuellement'));
  assert.ok(body.includes('exporté en PDF'));
  for (const item of validAttachments) assert.ok(body.includes(item.file.name));
  assert.equal(link.searchParams.has('attachment'), false);
  assert.equal(link.searchParams.has('attach'), false);
});
