import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

async function moduleUrl(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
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
const contactUrl = await moduleUrl('../src/lib/contact.ts');
const seo = await import(
  await moduleUrl('../src/lib/seo.ts', { './contact': contactUrl })
);
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
// Origine réservée aux tests, jamais une proposition de domaine de production.
const production = seo.createSeoConfig({
  VITE_SITE_URL: 'https://asm.example',
  VITE_SEO_INDEXABLE: 'true',
  VITE_CONTENT_BACKEND: 'supabase',
});

test('SEO sans domaine : noindex, pas de canonique devinée, sitemap vide et profils absents', () => {
  const config = seo.createSeoConfig({});
  for (const path of seo.PUBLIC_SEO_PATHS) {
    const metadata = seo.getSeoMetadata(path, config);
    assert.match(metadata.robots, /noindex/);
    assert.equal(metadata.canonical, '');
    assert.equal(metadata.structuredData, null);
    assert.equal(
      seo.renderSeoHead(metadata, config).includes('rel="canonical"'),
      false,
    );
  }
  assert.equal(seo.renderSeoSitemap(config).includes('<loc>'), false);
  assert.equal(seo.renderSeoRobots(config).includes('Sitemap:'), false);
  assert.deepEqual(config.social, {});
  assert.deepEqual(config.verification, {});
  assert.match(seo.renderLlmsTxt(config), /en préparation/);
});

test('SEO refuse origine non publique/ambiguë, activation sans domaine et démo indexable', () => {
  for (const origin of [
    'http://asm.example',
    'https://localhost',
    'https://127.0.0.1',
    'https://192.168.1.4',
    'https://test.local',
    'https://asm.example/foo',
    'https://asm.example/?x=1',
    'https://user:secret@asm.example',
    'https://asm.example:3000',
    'pas-une-url',
  ])
    assert.throws(() => seo.createSeoConfig({ VITE_SITE_URL: origin }));
  assert.throws(() => seo.createSeoConfig({ VITE_SEO_INDEXABLE: 'true' }));
  assert.throws(() =>
    seo.createSeoConfig({
      VITE_SITE_URL: 'https://asm.example',
      VITE_SEO_INDEXABLE: 'true',
      VITE_CONTENT_BACKEND: 'local',
    }),
  );
  assert.throws(() => seo.createSeoConfig({ VITE_SEO_INDEXABLE: 'TRUE' }));
});

test('Pages publiques : titres uniques, partage complet, canoniques sans paramètres', () => {
  const titles = new Set();
  for (const path of seo.PUBLIC_SEO_PATHS) {
    const metadata = seo.getSeoMetadata(
      path + '?utm_source=test#formulaire',
      production,
    );
    titles.add(metadata.title);
    assert.match(metadata.robots, /^index, follow/);
    assert.equal(metadata.canonical, 'https://asm.example' + path);
    const head = seo.renderSeoHead(metadata, production);
    for (const tag of [
      'og:title',
      'og:description',
      'og:type',
      'og:site_name',
      'og:locale',
      'og:url',
      'og:image',
      'og:image:width',
      'og:image:height',
      'og:image:type',
      'og:image:alt',
      'twitter:card',
      'twitter:title',
      'twitter:description',
      'twitter:image',
      'twitter:image:alt',
    ])
      assert.ok(head.includes(`="${tag}"`), tag);
    assert.ok(head.includes('https://asm.example/social/asm-share-v1.jpg'));
    assert.ok(!head.includes('unsplash'));
  }
  assert.equal(titles.size, 3);
});

test('Comptes, dossiers privés et URLs inconnues : noindex même en production', () => {
  for (const path of [
    '/connexion',
    '/admin',
    '/admin/users',
    '/participant',
    '/participant/candidatures/dossier-prive',
    '/donateur',
    '/commercial/prospects',
    '/inconnu',
    '/404',
  ]) {
    const metadata = seo.getSeoMetadata(path, production);
    assert.equal(metadata.robots, 'noindex, nofollow, nosnippet');
    assert.equal(metadata.canonical, '');
    assert.equal(metadata.structuredData, null);
    assert.equal(
      seo.renderSeoHead(metadata, production).includes('dossier-prive'),
      false,
    );
  }
});

test('Alias normalisés et langues sans inventer des URLs hreflang', () => {
  assert.equal(
    seo.getSeoMetadata('/tous-les-campagnes/', production).canonical,
    'https://asm.example/campagnes',
  );
  assert.equal(
    seo.getSeoMetadata('/projet', production).canonical,
    'https://asm.example/projets',
  );
  for (const lang of ['fr', 'en', 'de', 'es']) {
    const meta = seo.getSeoMetadata('/', production, lang);
    assert.equal(meta.language, lang);
    assert.equal(
      seo.renderSeoHead(meta, production).includes('hreflang'),
      false,
    );
  }
  assert.equal(seo.getSeoMetadata('/projets', production, 'de').language, 'fr');
});

test('JSON-LD véridique : identité/contact, WebSite/page, sans offre ni montants fictifs', () => {
  const config = seo.createSeoConfig({
    VITE_SITE_URL: 'https://asm.example/',
    VITE_SOCIAL_INSTAGRAM_URL: 'https://www.instagram.com/asm_test/',
  });
  const meta = seo.getSeoMetadata('/projets', config);
  const data = meta.structuredData;
  const organization = data['@graph'][0];
  assert.equal(organization['@type'], 'NGO');
  assert.equal(organization.email, 'contact@amour-solidarite.org');
  assert.equal(organization.telephone, '+33748265449');
  assert.deepEqual(organization.sameAs, [
    'https://www.instagram.com/asm_test/',
  ]);
  assert.equal(data['@graph'][2]['@type'], 'CollectionPage');
  const json = JSON.stringify(data);
  for (const forbidden of [
    'Product',
    'Offer',
    'aggregateRating',
    'taxID',
    'foundingDate',
    'PostalAddress',
    'SearchAction',
    'BreadcrumbList',
    'donationAmount',
    'contact@amour-solidarite-mondial.fr',
  ])
    assert.equal(json.includes(forbidden), false);
});

test('Vérifications réelles seulement : codes sûrs et URLs officielles de profil', () => {
  const config = seo.createSeoConfig({
    VITE_SITE_URL: 'https://asm.example',
    VITE_GOOGLE_SITE_VERIFICATION: 'test_Google-01',
    VITE_META_DOMAIN_VERIFICATION: 'test_Meta_02',
    VITE_BING_SITE_VERIFICATION: 'BING_TEST',
    VITE_PINTEREST_DOMAIN_VERIFICATION: 'PIN_TEST',
    VITE_X_SITE_HANDLE: '@asm_test',
  });
  const head = seo.renderSeoHead(seo.getSeoMetadata('/', config), config);
  for (const name of [
    'google-site-verification',
    'facebook-domain-verification',
    'msvalidate.01',
    'p:domain_verify',
    'twitter:site',
  ])
    assert.ok(head.includes(name));
  assert.equal(head.includes('tiktok-developers-site-verification'), false);
  assert.throws(() =>
    seo.createSeoConfig({ VITE_GOOGLE_SITE_VERIFICATION: 'test' }),
  );
  assert.throws(() =>
    seo.createSeoConfig({
      VITE_SITE_URL: 'https://asm.example',
      VITE_GOOGLE_SITE_VERIFICATION: '<meta name="inject">',
    }),
  );
  assert.throws(() =>
    seo.createSeoConfig({
      VITE_SOCIAL_INSTAGRAM_URL: 'https://evil.example/asm',
    }),
  );
  assert.throws(() =>
    seo.createSeoConfig({ VITE_SOCIAL_INSTAGRAM_URL: 'javascript:alert(1)' }),
  );
  assert.throws(() =>
    seo.createSeoConfig({ VITE_X_SITE_HANDLE: 'not-a-handle' }),
  );
});

test('Échappement HTML et JSON-LD : aucune injection de script ni doublon de balise', () => {
  const meta = seo.getSeoMetadata('/', production);
  const hostile = '</script><script>alert("x")</script>&';
  meta.title = hostile;
  meta.structuredData = { name: hostile };
  const rendered = seo.replaceSeoHead(html, meta, production);
  assert.equal(rendered.includes(hostile), false);
  assert.ok(rendered.includes('\\u003c/script\\u003e'));
  assert.equal((rendered.match(/<title/g) ?? []).length, 1);
  assert.equal((rendered.match(/name="robots"/g) ?? []).length, 1);
  const twice = seo.replaceSeoHead(rendered, meta, production);
  assert.equal(twice, rendered);
  assert.throws(() => seo.replaceSeoHead('<head></head>', meta, production));
});

test('Build SEO : HTML par route dans head sans JS, sitemap limité et llms.txt honnête', () => {
  const files = seo.buildSeoFiles(html, production);
  for (const path of [
    'index',
    'projets',
    'campagnes',
    'tous-les-campagnes',
    ...seo.PRIVATE_SEO_PATHS.map((p) => p.slice(1)),
    '404',
  ]) {
    assert.ok(files[path + '.html']);
    assert.ok(
      files[path + '.html'].indexOf('og:title') <
        files[path + '.html'].indexOf('</head>'),
    );
    assert.equal((files[path + '.html'].match(/<title/g) ?? []).length, 1);
  }
  assert.match(files['projets.html'], /Appels à projets solidaires/);
  assert.match(files['admin.html'], /noindex, nofollow, nosnippet/);
  assert.equal((files['sitemap.xml'].match(/<loc>/g) ?? []).length, 3);
  assert.ok(!files['sitemap.xml'].includes('participant'));
  assert.ok(!files['sitemap.xml'].includes('lastmod'));
  assert.match(
    files['robots.txt'],
    /Sitemap: https:\/\/asm.example\/sitemap.xml/,
  );
  assert.match(files['llms.txt'], /sans garantie/);
  assert.match(files['llms.txt'], /n’accorde aucune autorisation/);
});

test('Assets sociaux locaux : JPEG 1200×630 <600ko et marque PNG 512×512', async () => {
  const jpeg = await readFile(
    new URL('../public/social/asm-share-v1.jpg', import.meta.url),
  );
  assert.ok(jpeg.length < 600_000);
  assert.equal(jpeg.readUInt16BE(0), 0xffd8);
  let position = 2,
    dimensions;
  while (position < jpeg.length) {
    assert.equal(jpeg[position], 0xff);
    const marker = jpeg[position + 1];
    const length = jpeg.readUInt16BE(position + 2);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      dimensions = [
        jpeg.readUInt16BE(position + 7),
        jpeg.readUInt16BE(position + 5),
      ];
      break;
    }
    position += length + 2;
  }
  assert.deepEqual(dimensions, [1200, 630]);
  const png = await readFile(
    new URL('../public/social/asm-mark.png', import.meta.url),
  );
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [512, 512]);
});

test('Déploiement : clean URLs, redirection permanente, pas de fallback public sur dossier privé', async () => {
  const config = JSON.parse(
    await readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
  );
  assert.equal(config.cleanUrls, true);
  assert.deepEqual(config.redirects[0], {
    source: '/projet',
    destination: '/projets',
    permanent: true,
  });
  assert.ok(
    config.rewrites.some(
      (rule) =>
        rule.source === '/participant/:path+' &&
        rule.destination === '/participant',
    ),
  );
  assert.ok(
    config.headers[0].headers.some(
      (h) => h.key === 'X-Robots-Tag' && h.value.includes('noindex'),
    ),
  );
  assert.equal(
    config.rewrites.some((rule) => rule.destination === '/'),
    false,
  );
});
