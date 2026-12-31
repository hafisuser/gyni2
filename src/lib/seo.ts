import { ASM_PHONE, ASM_EMAIL } from './contact';

export type SeoLang = 'fr' | 'en' | 'de' | 'es';
export type SocialNetwork =
  'facebook' | 'instagram' | 'tiktok' | 'x' | 'linkedin' | 'youtube';
export interface SeoConfig {
  siteUrl: string;
  indexable: boolean;
  verification: Record<string, string>;
  social: Partial<Record<SocialNetwork, string>>;
  xHandle: string;
}
export const SITE_NAME = 'Amour Solidarité Mondial';
export const SOCIAL_IMAGE = '/social/asm-share-v1.jpg';
export const SEO_START = '<!-- asm-seo:start -->';
export const SEO_END = '<!-- asm-seo:end -->';
export const PUBLIC_SEO_PATHS = ['/', '/campagnes', '/projets'] as const;
export const PRIVATE_SEO_PATHS = [
  '/connexion',
  '/admin',
  '/participant',
  '/donateur',
  '/commercial',
] as const;
const SOCIAL_HOSTS: Record<SocialNetwork, string[]> = {
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com'],
  instagram: ['instagram.com', 'www.instagram.com'],
  tiktok: ['tiktok.com', 'www.tiktok.com'],
  x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'],
  linkedin: ['linkedin.com', 'www.linkedin.com'],
  youtube: ['youtube.com', 'www.youtube.com'],
};

/** Une URL officielle n’est jamais devinée depuis l’e-mail ou le host de preview. */
export function createSeoConfig(
  env: Record<string, string | undefined>,
): SeoConfig {
  const value = env.VITE_SITE_URL?.trim() ?? '';
  let siteUrl = '';
  if (value) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error('VITE_SITE_URL : origine HTTPS officielle attendue.');
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      !url.hostname.includes('.') ||
      url.hostname.endsWith('.local') ||
      /^(localhost|127\.|0\.|\[|\d+\.\d+\.\d+\.\d+$)/.test(url.hostname)
    )
      throw new Error(
        'VITE_SITE_URL : domaine HTTPS public sans chemin, port ni paramètres attendu.',
      );
    siteUrl = url.origin;
  }
  const indexFlag = env.VITE_SEO_INDEXABLE ?? 'false';
  if (!['true', 'false'].includes(indexFlag))
    throw new Error('VITE_SEO_INDEXABLE doit valoir true ou false.');
  if (indexFlag === 'true' && !siteUrl)
    throw new Error('Définir VITE_SITE_URL avant d’autoriser l’indexation.');
  if (indexFlag === 'true' && env.VITE_CONTENT_BACKEND !== 'supabase')
    throw new Error(
      'Ne pas indexer le mode local de démonstration. Finaliser le mode distant et les contenus avant ouverture SEO.',
    );
  const verification: Record<string, string> = {};
  for (const [variable, name] of Object.entries({
    VITE_GOOGLE_SITE_VERIFICATION: 'google-site-verification',
    VITE_BING_SITE_VERIFICATION: 'msvalidate.01',
    VITE_META_DOMAIN_VERIFICATION: 'facebook-domain-verification',
    VITE_PINTEREST_DOMAIN_VERIFICATION: 'p:domain_verify',
  })) {
    const token = env[variable]?.trim();
    if (!token) continue;
    if (!siteUrl || !/^[A-Za-z0-9._=-]{1,300}$/.test(token))
      throw new Error(
        `${variable} : définir le domaine et renseigner uniquement le code de vérification fourni, pas une balise HTML.`,
      );
    verification[name] = token;
  }
  const social: SeoConfig['social'] = {};
  for (const network of Object.keys(SOCIAL_HOSTS) as SocialNetwork[]) {
    const link = env[`VITE_SOCIAL_${network.toUpperCase()}_URL`]?.trim();
    if (!link) continue;
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      throw new Error(`URL officielle ${network} invalide.`);
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      url.pathname === '/' ||
      !SOCIAL_HOSTS[network].includes(url.hostname)
    )
      throw new Error(
        `Renseigner une URL HTTPS de profil officiel ${network}, sur le domaine de cette plateforme.`,
      );
    social[network] = url.href;
  }
  const xHandle = env.VITE_X_SITE_HANDLE?.trim() ?? '';
  if (xHandle && !/^@[A-Za-z0-9_]{1,15}$/.test(xHandle))
    throw new Error('VITE_X_SITE_HANDLE : identifiant public @compte attendu.');
  return {
    siteUrl,
    indexable: indexFlag === 'true',
    verification,
    social,
    xHandle,
  };
}

const TEXT = {
  fr: {
    home: [
      'Amour Solidarité Mondial — Solidarité et actions humanitaires',
      'Découvrez Amour Solidarité Mondial, ses actions de solidarité, ses campagnes et ses appels à projets en France et à l’international.',
    ],
    campaigns: [
      'Campagnes de solidarité — Amour Solidarité Mondial',
      'Découvrez les campagnes de solidarité d’Amour Solidarité Mondial et informez-vous sur les actions et leurs modalités de soutien.',
    ],
    projects: [
      'Appels à projets solidaires — Amour Solidarité Mondial',
      'Consultez les appels à projets d’Amour Solidarité Mondial, leurs objectifs, les conditions de candidature et les modalités de soumission.',
    ],
    private: [
      'Espace privé — Amour Solidarité Mondial',
      'Connexion sécurisée à votre espace ASM. Les informations et dossiers personnels ne sont pas destinés à l’indexation.',
    ],
    missing: [
      'Page introuvable — Amour Solidarité Mondial',
      'Cette page n’existe pas. Retrouvez l’accueil, les campagnes et les appels à projets d’Amour Solidarité Mondial.',
    ],
    image:
      'Amour Solidarité Mondial — Agir ensemble, faire grandir la solidarité',
  },
  en: {
    home: [
      'Amour Solidarité Mondial — Solidarity and humanitarian action',
      'Discover Amour Solidarité Mondial, its solidarity initiatives, campaigns and calls for projects in France and internationally.',
    ],
    campaigns: [
      'Solidarity campaigns — Amour Solidarité Mondial',
      'Explore Amour Solidarité Mondial solidarity campaigns, their initiatives and ways to support them.',
    ],
    projects: [
      'Solidarity project calls — Amour Solidarité Mondial',
      'Browse Amour Solidarité Mondial calls for projects, their objectives, eligibility requirements and application procedures.',
    ],
    private: [
      'Private account — Amour Solidarité Mondial',
      'Sign in to your private ASM account. Personal information and applications are not intended for indexing.',
    ],
    missing: [
      'Page not found — Amour Solidarité Mondial',
      'This page does not exist. Visit the Amour Solidarité Mondial homepage, campaigns or calls for projects.',
    ],
    image: 'Amour Solidarité Mondial — Working together for solidarity',
  },
  de: {
    home: [
      'Amour Solidarité Mondial — Solidarität und humanitäre Hilfe',
      'Entdecken Sie Amour Solidarité Mondial, Solidaritätsaktionen, Kampagnen und Projektaufrufe in Frankreich und weltweit.',
    ],
    campaigns: [
      'Solidaritätskampagnen — Amour Solidarité Mondial',
      'Entdecken Sie die Solidaritätskampagnen von Amour Solidarité Mondial und erfahren Sie mehr über ihre Unterstützung.',
    ],
    projects: [
      'Solidarische Projektaufrufe — Amour Solidarité Mondial',
      'Informieren Sie sich über die Projektaufrufe von Amour Solidarité Mondial, ihre Ziele, Bedingungen und Bewerbungsverfahren.',
    ],
    private: [
      'Privater Bereich — Amour Solidarité Mondial',
      'Anmeldung im privaten ASM-Bereich. Persönliche Informationen und Bewerbungen sind nicht zur Indexierung bestimmt.',
    ],
    missing: [
      'Seite nicht gefunden — Amour Solidarité Mondial',
      'Diese Seite existiert nicht. Besuchen Sie die Startseite, Kampagnen oder Projektaufrufe von Amour Solidarité Mondial.',
    ],
    image: 'Amour Solidarité Mondial — Gemeinsam für Solidarität',
  },
  es: {
    home: [
      'Amour Solidarité Mondial — Solidaridad y acción humanitaria',
      'Descubra Amour Solidarité Mondial, sus iniciativas solidarias, campañas y convocatorias de proyectos en Francia y a nivel internacional.',
    ],
    campaigns: [
      'Campañas solidarias — Amour Solidarité Mondial',
      'Descubra las campañas solidarias de Amour Solidarité Mondial, sus iniciativas y las modalidades para apoyarlas.',
    ],
    projects: [
      'Convocatorias de proyectos — Amour Solidarité Mondial',
      'Consulte las convocatorias de Amour Solidarité Mondial, sus objetivos, requisitos y procedimientos de presentación.',
    ],
    private: [
      'Espacio privado — Amour Solidarité Mondial',
      'Acceda a su espacio privado ASM. Los datos personales y las candidaturas no están destinados a la indexación.',
    ],
    missing: [
      'Página no encontrada — Amour Solidarité Mondial',
      'Esta página no existe. Consulte el inicio, las campañas y las convocatorias de Amour Solidarité Mondial.',
    ],
    image: 'Amour Solidarité Mondial — Actuar juntos por la solidaridad',
  },
} as const;
export interface SeoMetadata {
  title: string;
  description: string;
  locale: string;
  language: SeoLang;
  robots: string;
  canonical: string;
  image: string;
  imageAlt: string;
  publicPage: boolean;
  structuredData: Record<string, unknown> | null;
}
export function normaliseSeoPath(path: string): string {
  return path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
}
export function getSeoMetadata(
  path: string,
  config: SeoConfig,
  lang: SeoLang = 'fr',
): SeoMetadata {
  const pathname = normaliseSeoPath(path);
  const canonicalPath =
    pathname === '/projet'
      ? '/projets'
      : pathname === '/tous-les-campagnes'
        ? '/campagnes'
        : pathname;
  const publicPage = (PUBLIC_SEO_PATHS as readonly string[]).includes(
    canonicalPath,
  );
  const privatePage = PRIVATE_SEO_PATHS.some(
    (route) => pathname === route || pathname.startsWith(route + '/'),
  );
  const key =
    canonicalPath === '/'
      ? 'home'
      : canonicalPath === '/campagnes'
        ? 'campaigns'
        : canonicalPath === '/projets'
          ? 'projects'
          : privatePage
            ? 'private'
            : 'missing';
  // Le catalogue projets est aujourd’hui essentiellement français : pas de fausse version traduite.
  const language = key === 'projects' ? 'fr' : lang;
  const text = TEXT[language];
  const canonical =
    publicPage && config.siteUrl
      ? config.siteUrl + (canonicalPath === '/' ? '/' : canonicalPath)
      : '';
  const indexable = publicPage && config.indexable;
  const image = config.siteUrl + SOCIAL_IMAGE;
  let structuredData: SeoMetadata['structuredData'] = null;
  if (publicPage && config.siteUrl) {
    const root = config.siteUrl + '/';
    const organizationId = root + '#organization';
    const websiteId = root + '#website';
    const graph: Record<string, unknown>[] = [
      {
        '@type': 'NGO',
        '@id': organizationId,
        name: SITE_NAME,
        url: root,
        email: ASM_EMAIL,
        telephone: ASM_PHONE.international,
        logo: {
          '@type': 'ImageObject',
          url: config.siteUrl + '/social/asm-mark.png',
          width: 512,
          height: 512,
        },
        ...(Object.keys(config.social).length
          ? { sameAs: Object.values(config.social) }
          : {}),
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: root,
        name: SITE_NAME,
        inLanguage: 'fr',
        publisher: { '@id': organizationId },
      },
      {
        '@type': canonicalPath === '/' ? 'WebPage' : 'CollectionPage',
        '@id': canonical + '#webpage',
        url: canonical,
        name: text[key][0],
        description: text[key][1],
        inLanguage: language,
        isPartOf: { '@id': websiteId },
        about: { '@id': organizationId },
      },
    ];
    // Fil d’Ariane réservé aux pages qui en affichent réellement un : pas de balisage fictif.
    structuredData = { '@context': 'https://schema.org', '@graph': graph };
  }
  return {
    title: text[key][0],
    description: text[key][1],
    locale: { fr: 'fr_FR', en: 'en_GB', de: 'de_DE', es: 'es_ES' }[language],
    language,
    robots: indexable
      ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      : publicPage
        ? 'noindex, follow'
        : 'noindex, nofollow, nosnippet',
    canonical,
    image,
    imageAlt: text.image,
    publicPage,
    structuredData,
  };
}
export function escapeSeoHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}
export function serializeSeoJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
export function renderSeoHead(meta: SeoMetadata, config: SeoConfig): string {
  const metaTag = (name: string, value: string, property = false) =>
    `<meta data-asm-seo ${property ? 'property' : 'name'}="${escapeSeoHtml(name)}" content="${escapeSeoHtml(value)}" />`;
  const lines = [
    `<title data-asm-seo>${escapeSeoHtml(meta.title)}</title>`,
    metaTag('description', meta.description),
    metaTag('robots', meta.robots),
    metaTag('author', SITE_NAME),
    metaTag('application-name', SITE_NAME),
    metaTag('theme-color', '#115334'),
    metaTag('og:type', 'website', true),
    metaTag('og:site_name', SITE_NAME, true),
    metaTag('og:title', meta.title, true),
    metaTag('og:description', meta.description, true),
    metaTag('og:locale', meta.locale, true),
    metaTag('og:image', meta.image, true),
    metaTag('og:image:type', 'image/jpeg', true),
    metaTag('og:image:width', '1200', true),
    metaTag('og:image:height', '630', true),
    metaTag('og:image:alt', meta.imageAlt, true),
    metaTag('twitter:card', 'summary_large_image'),
    metaTag('twitter:title', meta.title),
    metaTag('twitter:description', meta.description),
    metaTag('twitter:image', meta.image),
    metaTag('twitter:image:alt', meta.imageAlt),
  ];
  if (meta.image.startsWith('https://'))
    lines.push(metaTag('og:image:secure_url', meta.image, true));
  if (meta.canonical)
    lines.push(
      `<link data-asm-seo rel="canonical" href="${escapeSeoHtml(meta.canonical)}" />`,
      metaTag('og:url', meta.canonical, true),
    );
  if (config.xHandle) lines.push(metaTag('twitter:site', config.xHandle));
  for (const [name, value] of Object.entries(config.verification))
    lines.push(metaTag(name, value));
  if (meta.structuredData)
    lines.push(
      `<script data-asm-seo type="application/ld+json">${serializeSeoJson(meta.structuredData)}</script>`,
    );
  return lines.join('\n    ');
}
export function replaceSeoHead(
  html: string,
  meta: SeoMetadata,
  config: SeoConfig,
): string {
  const start = html.indexOf(SEO_START),
    end = html.indexOf(SEO_END);
  if (start < 0 || end <= start)
    throw new Error('Repères SEO HTML absents ou invalides.');
  return (
    html.slice(0, start + SEO_START.length) +
    '\n    ' +
    renderSeoHead(meta, config) +
    '\n    ' +
    html.slice(end)
  );
}
export function renderSeoRobots(config: SeoConfig): string {
  return [
    '# Les espaces privés exigent aussi Auth/RLS ; robots.txt ne protège aucune donnée.',
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_SEO_PATHS.map((path) => `Disallow: ${path}`),
    ...(config.indexable
      ? [`Sitemap: ${config.siteUrl}/sitemap.xml`]
      : [
          '# Préparation : pages publiques noindex, aucun sitemap indexable annoncé.',
        ]),
    '',
  ].join('\n');
}
export function renderSeoSitemap(config: SeoConfig): string {
  const urls = config.indexable
    ? PUBLIC_SEO_PATHS.map(
        (path) =>
          `<url><loc>${escapeSeoHtml(config.siteUrl + path)}</loc></url>`,
      ).join('\n  ')
    : '';
  // Aucune fausse date lastmod, aucun compte/dossier, aucune URL de campagne de démonstration.
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>\n`;
}
export function renderLlmsTxt(config: SeoConfig): string {
  const link = (path: string) => config.siteUrl + path;
  return `# Amour Solidarité Mondial\n\n> Repères publics sur le site ASM. Fichier informatif facultatif, sans garantie d’utilisation par les moteurs ou assistants IA.\n\n${config.indexable ? 'Site public configuré pour l’indexation.' : 'Site en préparation : domaine et/ou indexation non activés. Ne pas traiter les contenus de démonstration comme des faits financiers vérifiés.'}\n\n## Pages publiques\n- [Accueil](${link('/')}): présentation de l’association et accès aux rubriques.\n- [Campagnes](${link('/campagnes')}): catalogue public des campagnes de solidarité.\n- [Appels à projets](${link('/projets')}): objectifs et modalités des appels affichés.\n\n## Identité et contact\nNom : Amour Solidarité Mondial.\nE-mail public : ${ASM_EMAIL}.\nTéléphone public : ${ASM_PHONE.display}.\n\n## Limites importantes\nLes espaces de compte, messages, candidatures et documents privés ne sont pas des sources publiques. Les conditions et montants faisant foi doivent être vérifiés dans les pages publiques et les documents officiels ASM à jour. Aucun reçu fiscal, paiement reçu, agrément ou financement n’est certifié par ce fichier. Consulter les modalités affichées sur le site avant toute démarche.\n\nCe fichier n’accorde aucune autorisation supplémentaire de collecte, d’accès aux données privées ou de réutilisation. Les accès techniques sont définis par les protections serveur et robots.txt.\n`;
}
export function buildSeoFiles(
  html: string,
  config: SeoConfig,
): Record<string, string> {
  const files: Record<string, string> = {
    'robots.txt': renderSeoRobots(config),
    'sitemap.xml': renderSeoSitemap(config),
    'llms.txt': renderLlmsTxt(config),
  };
  for (const path of [
    ...PUBLIC_SEO_PATHS,
    ...PRIVATE_SEO_PATHS,
    '/tous-les-campagnes',
    '/404',
  ]) {
    files[path === '/' ? 'index.html' : path.slice(1) + '.html'] =
      replaceSeoHead(html, getSeoMetadata(path, config), config);
  }
  return files;
}
