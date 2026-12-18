import type { ProjectCall } from './projects';

export const APPLICATION_STEPS = [
  'Identification du projet',
  'Informations sur le participant',
  'Informations professionnelles',
  'Informations sur votre soumission',
  'Pièces jointes nécessaires',
  'Déclarations sur l’honneur',
] as const;

export interface ApplicationFields {
  title: string;
  acronym: string;
  country: string;
  city: string;
  startDate: string;
  endDate: string;
  summary: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  participantCountry: string;
  organizationType: string;
  organizationName: string;
  registrationNumber: string;
  position: string;
  website: string;
  experience: string;
  objectives: string;
  beneficiaries: string;
  activities: string;
  expectedResults: string;
  totalBudget: string;
  requestedAmount: string;
  cofunding: string;
  partners: string;
  sustainability: string;
  timeline: string;
  truthful: boolean;
  authorized: boolean;
  compliant: boolean;
  fundingAcknowledged: boolean;
  localConsent: boolean;
  signature: string;
  signaturePlace: string;
}
export const EMPTY_APPLICATION: ApplicationFields = {
  title: '',
  acronym: '',
  country: '',
  city: '',
  startDate: '',
  endDate: '',
  summary: '',
  fullName: '',
  email: '',
  phone: '',
  address: '',
  participantCountry: '',
  organizationType: '',
  organizationName: '',
  registrationNumber: '',
  position: '',
  website: '',
  experience: '',
  objectives: '',
  beneficiaries: '',
  activities: '',
  expectedResults: '',
  totalBudget: '',
  requestedAmount: '',
  cofunding: '',
  partners: '',
  sustainability: '',
  timeline: '',
  truthful: false,
  authorized: false,
  compliant: false,
  fundingAcknowledged: false,
  localConsent: false,
  signature: '',
  signaturePlace: '',
};
export type FieldKey = keyof ApplicationFields;
export type TextFieldKey = {
  [K in FieldKey]: ApplicationFields[K] extends string ? K : never;
}[FieldKey];
export type DeclarationKey = Exclude<FieldKey, TextFieldKey>;
export interface FormField {
  key: TextFieldKey;
  label: string;
  type?:
    | 'text'
    | 'textarea'
    | 'date'
    | 'email'
    | 'tel'
    | 'url'
    | 'number'
    | 'select';
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  hint?: string;
  options?: { value: string; label: string }[];
  organizationOnly?: boolean;
}
export const FORM_FIELDS: FormField[][] = [
  [
    {
      key: 'title',
      label: 'Intitulé de votre projet',
      required: true,
      minLength: 5,
      maxLength: 180,
    },
    { key: 'acronym', label: 'Acronyme (facultatif)', maxLength: 30 },
    {
      key: 'country',
      label: 'Pays de réalisation',
      required: true,
      maxLength: 100,
    },
    {
      key: 'city',
      label: 'Ville / territoire d’intervention',
      required: true,
      maxLength: 160,
    },
    {
      key: 'startDate',
      label: 'Date de début prévue',
      type: 'date',
      required: true,
    },
    {
      key: 'endDate',
      label: 'Date de fin prévue',
      type: 'date',
      required: true,
    },
    {
      key: 'summary',
      label: 'Résumé du projet',
      type: 'textarea',
      required: true,
      minLength: 50,
      maxLength: 2000,
      hint: 'Décrivez le besoin identifié et votre réponse (50 à 2 000 caractères).',
    },
  ],
  [
    {
      key: 'fullName',
      label: 'Nom et prénom du participant / représentant',
      required: true,
      minLength: 2,
      maxLength: 160,
    },
    {
      key: 'email',
      label: 'Adresse e-mail du compte',
      type: 'email',
      required: true,
      maxLength: 254,
      hint: 'L’adresse du compte connecté sera associée au dossier.',
    },
    {
      key: 'phone',
      label: 'Téléphone avec indicatif pays',
      type: 'tel',
      required: true,
      maxLength: 30,
    },
    {
      key: 'address',
      label: 'Adresse de correspondance',
      type: 'textarea',
      required: true,
      minLength: 5,
      maxLength: 500,
    },
    {
      key: 'participantCountry',
      label: 'Pays de résidence',
      required: true,
      maxLength: 100,
    },
  ],
  [
    {
      key: 'organizationType',
      label: 'Vous candidatez en tant que',
      type: 'select',
      required: true,
      options: [
        { value: 'individual', label: 'Porteur de projet individuel' },
        { value: 'association', label: 'Association / ONG' },
        { value: 'company', label: 'Entreprise / PME' },
        { value: 'consortium', label: 'Consortium / groupement' },
        { value: 'other', label: 'Autre structure' },
      ],
    },
    {
      key: 'organizationName',
      label: 'Nom de la structure / du chef de file',
      required: true,
      maxLength: 180,
      organizationOnly: true,
    },
    {
      key: 'registrationNumber',
      label: 'Numéro d’immatriculation / d’enregistrement',
      required: true,
      maxLength: 100,
      organizationOnly: true,
      hint: 'SIRET, RCCM, numéro d’association ou équivalent dans votre pays.',
    },
    {
      key: 'position',
      label: 'Fonction / activité professionnelle',
      required: true,
      maxLength: 160,
    },
    {
      key: 'website',
      label: 'Site internet (facultatif)',
      type: 'url',
      maxLength: 300,
      hint: 'Adresse complète commençant par https:// ou http://.',
    },
    {
      key: 'experience',
      label: 'Expériences et compétences en lien avec le projet',
      type: 'textarea',
      required: true,
      minLength: 40,
      maxLength: 3000,
    },
  ],
  [
    {
      key: 'objectives',
      label: 'Objectifs du projet',
      type: 'textarea',
      required: true,
      minLength: 50,
      maxLength: 4000,
    },
    {
      key: 'beneficiaries',
      label: 'Bénéficiaires visés et nombre estimé',
      type: 'textarea',
      required: true,
      minLength: 20,
      maxLength: 2000,
    },
    {
      key: 'activities',
      label: 'Actions et moyens de mise en œuvre',
      type: 'textarea',
      required: true,
      minLength: 50,
      maxLength: 5000,
    },
    {
      key: 'expectedResults',
      label: 'Résultats attendus et indicateurs de suivi',
      type: 'textarea',
      required: true,
      minLength: 40,
      maxLength: 3000,
    },
    {
      key: 'totalBudget',
      label: 'Budget total du projet (€)',
      type: 'number',
      required: true,
    },
    {
      key: 'requestedAmount',
      label: 'Financement demandé à ASM (€)',
      type: 'number',
      required: true,
    },
    {
      key: 'cofunding',
      label: 'Autres financements prévus (€ — facultatif)',
      type: 'number',
      hint: 'Fonds propres, apports des partenaires et autres subventions.',
    },
    {
      key: 'partners',
      label: 'Partenaires et responsabilités (facultatif)',
      type: 'textarea',
      maxLength: 3000,
    },
    {
      key: 'timeline',
      label: 'Calendrier et principales étapes',
      type: 'textarea',
      required: true,
      minLength: 30,
      maxLength: 3000,
    },
    {
      key: 'sustainability',
      label: 'Pérennité, maintenance et impact à long terme',
      type: 'textarea',
      required: true,
      minLength: 40,
      maxLength: 3000,
    },
  ],
];
export const DECLARATIONS: { key: DeclarationKey; label: string }[] = [
  {
    key: 'truthful',
    label:
      'Je certifie sur l’honneur l’exactitude des informations fournies et l’authenticité des documents joints.',
  },
  {
    key: 'authorized',
    label:
      'Je déclare être autorisé(e) à présenter ce projet et, le cas échéant, à représenter la structure ou le consortium indiqué.',
  },
  {
    key: 'compliant',
    label:
      'Je m’engage à respecter les obligations légales applicables, la transparence financière et à déclarer tout conflit d’intérêts lié au projet.',
  },
  {
    key: 'fundingAcknowledged',
    label:
      'Je comprends qu’une candidature ne garantit aucun financement et que les conditions définitives seront précisées dans les règlements officiels.',
  },
  {
    key: 'localConsent',
    label:
      'J’accepte l’enregistrement de ce dossier et de ses pièces jointes dans le navigateur de cet appareil, en mode démonstration. Je comprends qu’aucun dossier n’est transmis à ASM et que je peux supprimer cet enregistrement local.',
  },
];
export const ATTACHMENT_KINDS = {
  description: 'Présentation détaillée du projet',
  budget: 'Budget prévisionnel détaillé',
  registration:
    'Justificatif d’existence légale de la structure / du chef de file',
  supporting: 'Autre document utile (facultatif)',
} as const;
export type AttachmentKind = keyof typeof ATTACHMENT_KINDS;
export interface ApplicationAttachment {
  id: string;
  kind: AttachmentKind;
  file: File;
}
export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const MAX_TOTAL_SIZE = 20 * 1024 * 1024;
export const MAX_ATTACHMENTS = 6;
export const ACCEPTED_FILE_TYPES = '.pdf,.jpg,.jpeg,.png,.xlsx';

export function validateAttachment(
  file: Pick<File, 'name' | 'size' | 'type'>,
): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mime: Record<string, string[]> = {
    pdf: ['application/pdf'],
    jpg: ['image/jpeg'],
    jpeg: ['image/jpeg'],
    png: ['image/png'],
    xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  };
  if (
    !extension ||
    !mime[extension] ||
    (file.type && !mime[extension].includes(file.type))
  )
    return 'Format non autorisé. Utilisez PDF, JPG, PNG ou XLSX.';
  if (file.size === 0) return 'Le fichier est vide.';
  if (file.size > MAX_FILE_SIZE)
    return 'Chaque fichier doit peser au maximum 5 Mo.';
  return null;
}

/** Vérification minimale de signature, en complément des limites côté navigateur. */
export async function validateAttachmentContent(
  file: File,
): Promise<string | null> {
  const error = validateAttachment(file);
  if (error) return error;
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const ext = file.name.split('.').pop()?.toLowerCase();
  const signatures: Record<string, number[]> = {
    pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
    jpg: [0xff, 0xd8, 0xff],
    jpeg: [0xff, 0xd8, 0xff],
    png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    xlsx: [0x50, 0x4b, 0x03, 0x04],
  };
  return signatures[ext!].every((byte, i) => bytes[i] === byte)
    ? null
    : 'Le contenu du fichier ne correspond pas au format annoncé.';
}

export function fieldsForStep(
  step: number,
  fields: ApplicationFields,
): FormField[] {
  return (FORM_FIELDS[step] ?? [])
    .filter(
      (field) =>
        !field.organizationOnly || fields.organizationType !== 'individual',
    )
    .map((field) =>
      field.key === 'partners' && fields.organizationType === 'consortium'
        ? {
            ...field,
            label: 'Partenaires du consortium et responsabilités',
            required: true,
            minLength: 30,
          }
        : field,
    );
}
const validDate = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  !Number.isNaN(Date.parse(date)) &&
  new Date(date).toISOString().slice(0, 10) === date;
export function validateApplicationStep(
  step: number,
  fields: ApplicationFields,
  attachments: ApplicationAttachment[],
  project: ProjectCall,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fieldsForStep(step, fields)) {
    const value = fields[field.key].trim();
    if (field.required && !value)
      errors[field.key] = 'Ce champ est obligatoire.';
    else if (value && field.minLength && value.length < field.minLength)
      errors[field.key] = `Saisissez au moins ${field.minLength} caractères.`;
    else if (field.maxLength && value.length > field.maxLength)
      errors[field.key] = `Maximum ${field.maxLength} caractères.`;
    else if (
      value &&
      field.type === 'email' &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    )
      errors[field.key] = 'Saisissez une adresse e-mail valide.';
    else if (
      value &&
      field.type === 'tel' &&
      !/^\+?[\d\s().-]{7,30}$/.test(value)
    )
      errors[field.key] =
        'Saisissez un numéro de téléphone valide avec indicatif.';
    else if (
      value &&
      field.type === 'url' &&
      !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(value)
    )
      errors[field.key] = 'Saisissez une URL http:// ou https:// valide.';
    else if (value && field.type === 'date' && !validDate(value))
      errors[field.key] = 'Saisissez une date valide.';
    else if (
      field.options &&
      !field.options.some((option) => option.value === value)
    )
      errors[field.key] = 'Sélectionnez une option valide.';
    else if (
      value &&
      field.type === 'number' &&
      (!Number.isFinite(Number(value)) ||
        Number(value) < 0 ||
        (field.required && Number(value) === 0))
    )
      errors[field.key] = 'Saisissez un montant positif valide.';
  }
  if (
    step === 0 &&
    validDate(fields.startDate) &&
    validDate(fields.endDate) &&
    fields.endDate < fields.startDate
  )
    errors.endDate =
      'La fin du projet doit être postérieure ou égale à son début.';
  if (
    step === 2 &&
    project.id === 11 &&
    fields.organizationType !== 'consortium'
  )
    errors.organizationType =
      'Le fonds Projet Novae est réservé aux consortiums multi-acteurs.';
  if (step === 3) {
    if (Number(fields.requestedAmount) > Number(fields.totalBudget))
      errors.requestedAmount =
        'Le financement demandé ne peut pas dépasser le budget total du projet.';
    if (Number(fields.requestedAmount) > project.budget)
      errors.requestedAmount =
        'Le montant demandé dépasse l’enveloppe globale annoncée pour ce programme.';
    if (
      Number(fields.cofunding) + Number(fields.requestedAmount) >
      Number(fields.totalBudget)
    )
      errors.cofunding =
        'Le cumul des financements dépasse le budget total du projet.';
  }
  if (step === 4) {
    const requiredKinds: AttachmentKind[] =
      fields.organizationType === 'individual'
        ? ['description', 'budget']
        : ['description', 'budget', 'registration'];
    for (const kind of requiredKinds)
      if (!attachments.some((attachment) => attachment.kind === kind))
        errors[kind] = 'Ajoutez ce document obligatoire.';
    if (attachments.length > MAX_ATTACHMENTS)
      errors.attachments = 'Vous pouvez joindre au maximum 6 fichiers.';
    if (
      attachments.reduce((total, item) => total + item.file.size, 0) >
      MAX_TOTAL_SIZE
    )
      errors.attachments =
        'Le total des pièces jointes ne doit pas dépasser 20 Mo.';
    for (const attachment of attachments) {
      const error = validateAttachment(attachment.file);
      if (error) errors[attachment.kind] = error;
    }
  }
  if (step === 5) {
    for (const declaration of DECLARATIONS)
      if (fields[declaration.key] !== true)
        errors[declaration.key] = 'Cette déclaration est obligatoire.';
    if (fields.signature.trim().length < 2 || fields.signature.length > 160)
      errors.signature = 'Saisissez votre nom et prénom (2 à 160 caractères).';
    if (!fields.signaturePlace.trim() || fields.signaturePlace.length > 160)
      errors.signaturePlace =
        'Indiquez le lieu de la déclaration (160 caractères maximum).';
  }
  return errors;
}
