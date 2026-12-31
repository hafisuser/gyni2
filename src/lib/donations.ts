import { CONTENT_MODE } from './backend';
/**
 * Enregistrement des dons — persistence locale (simulation/mock).
 *
 * Un don est capturé au moment du parcours de simulation confirmé, avant la création du
 * compte. Il est ensuite automatiquement rattaché au compte donateur dès
 * que le compte est créé (liaison par email, et userId renseigné).
 *
 * Storage : localStorage, clé `asm-donations`.
 */

export type DonationMethod = 'virement' | 'card' | 'crypto' | 'fast_transfer';
export type DonationFrequency = 'oneTime' | 'monthly';

export interface Donation {
  id: string;
  /** Identifiant du compte donateur (vide jusqu'à la création du compte). */
  userId: string;
  /** Email du donateur — clé de rattachement au compte. */
  email: string;
  campaignId: number;
  /** Nom de campagne affiché au moment du don (déjà localisé). */
  campaignName: string;
  amount: number;
  frequency: DonationFrequency;
  method: DonationMethod;
  createdAt: string;
}

export const DONATIONS_STORAGE_KEY = 'asm-donations';
export const DONATIONS_CHANGED = 'asm-donations-changed';
const STORAGE_KEY = DONATIONS_STORAGE_KEY;

export function readDonations(): Donation[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isDonation))
    throw new Error(
      'L’historique local des dons est illisible. Aucune donnée n’a été remplacée.',
    );
  return parsed;
}
export function isDonation(value: unknown): value is Donation {
  if (!value || typeof value !== 'object') return false;
  const donation = value as Donation;
  return (
    ['id', 'userId', 'email', 'campaignName', 'createdAt'].every(
      (key) => typeof donation[key as keyof Donation] === 'string',
    ) &&
    !!donation.id &&
    Number.isSafeInteger(donation.campaignId) &&
    donation.campaignId > 0 &&
    typeof donation.amount === 'number' &&
    Number.isFinite(donation.amount) &&
    donation.amount > 0 &&
    donation.amount <= 1000000000 &&
    ['oneTime', 'monthly'].includes(donation.frequency) &&
    ['virement', 'card', 'crypto', 'fast_transfer'].includes(donation.method) &&
    Number.isFinite(Date.parse(donation.createdAt))
  );
}
function writeDonations(list: Donation[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(DONATIONS_CHANGED));
}

/** Enregistre un nouveau don (userId vide tant que le compte n'existe pas). */
export function addDonation(
  input: Omit<Donation, 'id' | 'userId' | 'createdAt'> & {
    userId?: string;
  },
): Donation {
  if (CONTENT_MODE !== 'local')
    throw new Error(
      'Le paiement réel reste à raccorder. Aucun don ne peut être confirmé par le navigateur.',
    );
  const donation: Donation = {
    id: 'don-' + crypto.randomUUID(),
    userId: input.userId ?? '',
    email: input.email.trim().toLowerCase(),
    campaignId: input.campaignId,
    campaignName: input.campaignName,
    amount: Math.round(input.amount * 100) / 100,
    frequency: input.frequency,
    method: input.method,
    createdAt: new Date().toISOString(),
  };
  if (!isDonation(donation))
    throw new Error('Les informations du don sont invalides.');
  const next = [...readDonations(), donation];
  writeDonations(next);
  return donation;
}

/** Rattache tous les dons (encore sans compte) d'un email à un compte. */
export function linkDonationsToUser(email: string, userId: string): void {
  const emailLower = email.trim().toLowerCase();
  writeDonations(
    readDonations().map((d) =>
      d.email === emailLower && !d.userId ? { ...d, userId } : d,
    ),
  );
}

/** Dons rattachés à un compte (par userId, fallback par email). */
export function getDonationsByUser(userId: string, email?: string): Donation[] {
  const emailLower = email?.trim().toLowerCase();
  return readDonations().filter(
    (d) =>
      (!!userId && d.userId === userId) ||
      (!d.userId && emailLower && d.email.trim().toLowerCase() === emailLower),
  );
}

/** Tous les dons d'un email (compte ou non encore créé). */
export function getDonationsByEmail(email: string): Donation[] {
  const emailLower = email.trim().toLowerCase();
  return readDonations().filter((d) => d.email === emailLower);
}

/** Total des dons d'un email (ou d'un utilisateur). */
export function getTotalDonations(userId: string, email?: string): number {
  return getDonationsByUser(userId, email).reduce(
    (sum, d) => sum + d.amount,
    0,
  );
}
