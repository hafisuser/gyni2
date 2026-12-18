import type { Campaign, Localized } from './campaigns';
import type { ProjectCall } from './projects';

export type ContentKind = 'campaigns' | 'project_calls';
export type ContentItem = Campaign | ProjectCall;
export type ContentRecord<T> = { item: T; revision: number };
const campaignCategories = [
  'environment',
  'education',
  'water',
  'health',
  'solidarity',
];
const projectCategories = [
  'solidarity',
  'health',
  'energy',
  'food',
  'digital',
  'logistics',
  'strategic',
];
export const CAMPAIGN_TEXT_FIELDS = [
  'name',
  'role',
  'quote',
  'description',
  'date',
  'mentor',
  'cta',
] as const;
export const LANG_CODES = ['fr', 'en', 'de', 'es'] as const;

export function safeImageUrl(value: string): boolean {
  return /^\/(?!\/)[^\s\\]+$/.test(value) || /^https:\/\/[^\s\\]+$/.test(value);
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function text(value: unknown, required = false): boolean {
  return (
    typeof value === 'string' &&
    value.length <= 20000 &&
    (!required || value.trim().length > 0)
  );
}
function number(value: unknown, min = 0, integer = false): boolean {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= Number.MAX_SAFE_INTEGER &&
    (!integer || Number.isSafeInteger(value))
  );
}
function strings(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 200 &&
    value.every((v) => text(v, true))
  );
}
export function validateContent(
  kind: ContentKind,
  value: unknown,
): asserts value is ContentItem {
  if (!object(value) || !number(value.id, 1, true))
    throw new Error('Identifiant invalide.');
  if (!text(value.image, true) || !safeImageUrl(value.image as string))
    throw new Error(
      'Image : utilisez une URL https:// ou un chemin local commençant par /.',
    );
  if (kind === 'campaigns') {
    if (!campaignCategories.includes(value.category as string))
      throw new Error('Catégorie de campagne invalide.');
    for (const key of CAMPAIGN_TEXT_FIELDS) {
      const field = value[key];
      if (
        !object(field) ||
        !LANG_CODES.every((lang) => text(field[lang], true))
      )
        throw new Error(`Le champ ${key} est requis dans les quatre langues.`);
    }
    if (
      !number(value.goal, 0.01) ||
      !number(value.raised) ||
      !number(value.supporters, 0, true) ||
      !number(value.daysLeft, 0, true) ||
      typeof value.featured !== 'boolean'
    )
      throw new Error(
        'Montants, nombre de soutiens ou jours restants invalides.',
      );
  } else {
    if (
      !projectCategories.includes(value.category as string) ||
      !text(value.title, true) ||
      !text(value.summary, true) ||
      !text(value.imageAlt, true) ||
      !text(value.funding, true) ||
      !number(value.budget, 0.01)
    )
      throw new Error(
        'Titre, résumé, financement, catégorie, texte alternatif et budget positif requis.',
      );
    for (const key of ['applicants', 'eligibleProjects', 'conditions'])
      if (!strings(value[key]))
        throw new Error(`Renseignez au moins une ligne dans ${key}.`);
    for (const key of [
      'applicantIntro',
      'projectIntro',
      'impactDuration',
      'conclusion',
    ])
      if (value[key] !== undefined && !text(value[key]))
        throw new Error(`Champ ${key} invalide.`);
    if (value.fundingRange !== undefined) {
      const range = value.fundingRange;
      if (
        !object(range) ||
        !number(range.min) ||
        !number(range.max, 0.01) ||
        Number(range.min) > Number(range.max) ||
        !['projet', 'projet ou consortium', 'consortium'].includes(
          range.unit as string,
        )
      )
        throw new Error('Fourchette de financement invalide.');
    }
  }
}
export function localized(value: string): Localized {
  return { fr: value, en: value, de: value, es: value };
}
export function newContent(kind: ContentKind): ContentItem {
  const id = Date.now() * 100 + Math.floor(Math.random() * 100);
  if (kind === 'campaigns')
    return {
      id,
      name: localized('Nouvelle campagne'),
      category: 'solidarity',
      role: localized('Collecte solidaire'),
      image: '/images/projects/solidarite.jpg',
      quote: localized('Agissons ensemble.'),
      description: localized('Décrivez cette campagne.'),
      raised: 0,
      goal: 10000,
      supporters: 0,
      daysLeft: 30,
      date: localized('À définir'),
      mentor: localized('Équipe ASM'),
      cta: localized('Soutenir cette campagne'),
      featured: false,
    };
  return {
    id,
    title: 'Nouvel appel à projets',
    category: 'solidarity',
    budget: 10000,
    image: '/images/projects/solidarite.jpg',
    imageAlt: 'Illustration de solidarité',
    summary: 'Décrivez cet appel à projets.',
    applicants: ['Associations'],
    eligibleProjects: ['Initiatives solidaires'],
    conditions: ['Présenter un budget détaillé.'],
    funding: 'Précisez les modalités de financement.',
  };
}
