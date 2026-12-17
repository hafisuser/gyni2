import type { ProjectApplication } from './projectApplications';
import { APPLICATION_STEPS, fieldsForStep } from './projectApplicationForm';

/** Adresse de contact déjà affichée dans le pied de page du site. */
export const ASM_APPLICATION_EMAIL = 'contact@amour-solidarite.org';

export function applicationPreviewPath(id: string): string {
  return `/participant/candidatures/${encodeURIComponent(id)}`;
}

export function formatApplicationAmount(value: string): string {
  if (!value.trim()) return 'Non renseigné';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount)
    : value;
}

export function formatApplicationDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('fr-FR', {
        timeZone: 'UTC',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}

/** Les quatre premières parties réutilisent le schéma du formulaire, sans tronquer les réponses. */
export function getApplicationPreviewSections(application: ProjectApplication) {
  return [0, 1, 2, 3].map((step) => ({
    title: APPLICATION_STEPS[step],
    fields: fieldsForStep(step, application.fields).map((field) => {
      const raw = application.fields[field.key];
      let value = raw.trim() ? raw : 'Non renseigné';
      if (raw.trim()) {
        if (field.type === 'number') value = formatApplicationAmount(raw);
        else if (field.type === 'date') value = formatApplicationDate(raw);
        else if (field.options)
          value =
            field.options.find((option) => option.value === raw)?.label ?? raw;
      }
      return { key: field.key, label: field.label, value };
    }),
  }));
}

/** Ouvre un brouillon dans le logiciel de messagerie, sans envoi ni pièce jointe automatiques. */
export function buildApplicationEmailUrl(
  application: ProjectApplication,
): string {
  const singleLine = (value: string) => value.replace(/[\r\n]+/g, ' ');
  const subject = `Candidature ASM — Programme n° ${application.programId} — ${singleLine(application.fields.title)}`;
  const body = [
    'Bonjour à l’équipe Amour Solidarité Mondial,',
    '',
    `Je souhaite vous présenter ma candidature au programme n° ${application.programId} : ${application.programTitle}.`,
    `Projet : ${application.fields.title}`,
    `Référence locale du dossier : ${application.id}`,
    `Participant / représentant : ${application.fields.fullName}`,
    `E-mail : ${application.fields.email}`,
    `Financement demandé : ${formatApplicationAmount(application.fields.requestedAmount)}`,
    '',
    'Documents à joindre manuellement à ce message avant de l’envoyer :',
    '- Le formulaire de candidature exporté en PDF.',
    ...application.attachments.map((attachment) => `- ${attachment.file.name}`),
    '',
    'Ce dossier a été préparé sur le portail ASM. Son enregistrement local ne constitue pas un dépôt ni un accusé de réception auprès d’ASM.',
    '',
    'Cordialement,',
    application.fields.fullName,
  ].join('\r\n');
  return `mailto:${ASM_APPLICATION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
