/**
 * Service d'envoi d'emails — version simulée (démo).
 *
 * Sans paramètres SMTP réels, les envois sont simulés : l'email est loggué
 * dans la console et stocké dans une file locale (localStorage) pour
 * inspection. Le vrai SMTP sera paramétré plus tard ; à ce moment-là,
 * remplacer le corps des fonctions par un appel au service d'email réel
 * (SendGrid, Resend, SMTP…).
 */

const OUTBOX_KEY = 'asm-mail-outbox';

export interface AccountConfirmationParams {
  email: string;
  name: string;
  amount?: number;
  frequency?: string;
}

interface OutboxEntry {
  to: string;
  subject: string;
  body: string;
  sentAt: string;
}

function readOutbox(): OutboxEntry[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pushOutbox(entry: OutboxEntry): void {
  try {
    const next = [...readOutbox(), entry];
    // Conservation des 20 derniers envois
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(next.slice(-20)));
  } catch {
    // localStorage inaccessible — l'envoi reste logged côté console
  }
}

/**
 * Envoie la confirmation de création de compte après un don confirmé.
 * Simule une latence réseau et stocke l'email dans la file d'envoi locale.
 */
export async function sendAccountConfirmationEmail(
  params: AccountConfirmationParams,
): Promise<void> {
  const amount =
    params.amount !== undefined ? ` ${params.amount} €` : '';
  const frequency = params.frequency ? ` (${params.frequency})` : '';
  const subject = 'Votre compte Amour Solidarité Mondial a été créé';
  const body = [
    `Bonjour ${params.name},`,
    '',
    'Merci pour votre don ! Votre compte donateur a été créé automatiquement :',
    `  - Email : ${params.email}`,
    `  - Espace : Donateur`,
    `  - Don :${amount}${frequency}`,
    '',
    'Le don a été enregistré dans votre compte. Vous pouvez désormais',
    'accéder à votre espace donateur pour suivre vos campagnes, vos dons',
    'et la transparence financière.',
    '',
    'Avec toute notre gratitude,',
    'L’équipe Amour Solidarité Mondial',
  ].join('\n');

  // Simulation d'un envoi réel (latence réseau)
  await new Promise((resolve) => setTimeout(resolve, 300));

  // Log pour la démo (remplacer par l'appel au vrai service plus tard)
  console.info(`[mail] → ${params.email} | ${subject}`, body);
  pushOutbox({
    to: params.email,
    subject,
    body,
    sentAt: new Date().toISOString(),
  });
}

/**
 * Relance l'envoi de la confirmation de compte pour un email donné.
 * À paramétrer plus tard avec l'interface de relance (compte resend).
 */
export async function resendAccountConfirmationEmail(
  email: string,
): Promise<void> {
  await sendAccountConfirmationEmail({ email, name: email });
}

/**
 * Notifie l'administration d'une nouvelle inscription en attente de validation.
 * Le mail est loggué et stocké dans la file d'envoi locale (simulation).
 */
export async function notifyAdminOfRegistration(params: {
  name: string;
  email: string;
  space: string;
}): Promise<void> {
  const subject = 'Nouvelle inscription à valider';
  const body = [
    `Bonjour,`,
    '',
    'Une nouvelle inscription a été soumise via la page de connexion',
    'et attend une validation par l\'administration :',
    `  - Nom : ${params.name}`,
    `  - Email : ${params.email}`,
    `  - Espace souhaité : ${params.space}`,
    '',
    'Ouvrez le tableau de bord de l\'espace admin pour valider ou refuser',
    'cette inscription.',
    '',
    'L’équipe Amour Solidarité Mondial',
  ].join('\n');

  await new Promise((resolve) => setTimeout(resolve, 300));
  console.info(`[mail] → admin | ${subject}`, body);
  pushOutbox({
    to: 'admin@amour-solidarite.org',
    subject,
    body,
    sentAt: new Date().toISOString(),
  });
}

/**
 * Confirme à l'utilisateur qu'une inscription a été validée.
 */
export async function notifyRegistrationApproved(params: {
  name: string;
  email: string;
  space: string;
}): Promise<void> {
  const subject = 'Votre inscription a été validée';
  const body = [
    `Bonjour ${params.name},`,
    '',
    'Félicitations ! Votre inscription a été validée par l\'administration.',
    'Votre compte est désormais actif :',
    `  - Email : ${params.email}`,
    `  - Espace : ${params.space}`,
    '',
    'Vous pouvez désormais vous connecter à votre espace.',
    '',
    'Avec toute notre gratitude,',
    'L’équipe Amour Solidarité Mondial',
  ].join('\n');

  await new Promise((resolve) => setTimeout(resolve, 300));
  console.info(`[mail] → ${params.email} | ${subject}`, body);
  pushOutbox({
    to: params.email,
    subject,
    body,
    sentAt: new Date().toISOString(),
  });
}

/**
 * Informe l'utilisateur qu'une inscription a été refusée.
 */
export async function notifyRegistrationRejected(params: {
  name: string;
  email: string;
}): Promise<void> {
  const subject = 'Statut de votre inscription';
  const body = [
    `Bonjour ${params.name},`,
    '',
    'Votre inscription a été examinée par l\'administration.',
    'Nous regrettons de vous informer qu\'elle n\'a pas été validée pour le moment.',
    '',
    'Vous pourrez effectuer une nouvelle inscription à tout moment.',
    '',
    'L’équipe Amour Solidarité Mondial',
  ].join('\n');

  await new Promise((resolve) => setTimeout(resolve, 300));
  console.info(`[mail] → ${params.email} | ${subject}`, body);
  pushOutbox({
    to: params.email,
    subject,
    body,
    sentAt: new Date().toISOString(),
  });
}
