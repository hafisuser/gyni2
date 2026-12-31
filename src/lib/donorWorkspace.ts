import type { AppUser } from '@/auth/AuthContext';
import { CONTENT_MODE, getBackendClient } from './backend';
import { getDonationsByUser, isDonation, type Donation } from './donations';

export interface DonorEntry extends Donation {
  status: 'simulation' | 'pending' | 'confirmed' | 'refunded';
}
export const DONOR_STATUS: Record<DonorEntry['status'], string> = {
  simulation: 'Simulation locale',
  pending: 'En attente de confirmation',
  confirmed: 'Confirmé',
  refunded: 'Remboursé',
};
export const DONATION_METHODS = {
  virement: 'Virement',
  card: 'Carte bancaire',
  crypto: 'Cryptomonnaie',
  fast_transfer: 'Transfert rapide',
};
export async function loadDonorEntries(user: AppUser): Promise<DonorEntry[]> {
  if (user.space !== 'donateur') throw new Error('Accès réservé au donateur.');
  if (CONTENT_MODE === 'local')
    return getDonationsByUser(user.id, user.email)
      .map((d) => ({ ...d, status: 'simulation' as const }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const records: DonorEntry[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await getBackendClient()
      .from('donor_donations')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + 499);
    if (error)
      throw new Error(
        'Impossible de charger les dons. Vérifiez la connexion et la migration Supabase.',
      );
    for (const row of data ?? []) {
      const entry: DonorEntry = {
        id: row.id,
        userId: row.user_id,
        email: row.email,
        campaignId: row.campaign_id,
        campaignName: row.campaign_name,
        amount: Number(row.amount),
        frequency: row.frequency,
        method: row.method,
        createdAt: row.created_at,
        status: row.status,
      };
      if (
        !isDonation(entry) ||
        !['pending', 'confirmed', 'refunded'].includes(entry.status)
      )
        throw new Error('Un don transmis par la base est invalide.');
      records.push(entry);
    }
    if ((data?.length ?? 0) < 500) break;
  }
  return records;
}
export interface DonorFilters {
  search: string;
  year: string;
  frequency: 'all' | 'oneTime' | 'monthly';
}
export function filterDonorEntries(
  entries: DonorEntry[],
  filters: DonorFilters,
): DonorEntry[] {
  return entries.filter(
    (entry) =>
      (filters.year === 'all' ||
        String(new Date(entry.createdAt).getFullYear()) === filters.year) &&
      (filters.frequency === 'all' || entry.frequency === filters.frequency) &&
      `${entry.campaignName} ${entry.id}`
        .toLocaleLowerCase('fr')
        .includes(filters.search.trim().toLocaleLowerCase('fr')),
  );
}
export function donorSummary(entries: DonorEntry[], now = new Date()) {
  const counted = entries.filter(
    (entry) => entry.status === 'simulation' || entry.status === 'confirmed',
  );
  const sum = (rows: DonorEntry[]) =>
    Math.round(rows.reduce((value, entry) => value + entry.amount, 0) * 100) /
    100;
  const currentMonth = counted.filter((entry) => {
    const date = new Date(entry.createdAt);
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  });
  return {
    total: sum(counted),
    thisMonth: sum(currentMonth),
    campaignCount: new Set(entries.map((entry) => entry.campaignId)).size,
    recordCount: entries.length,
    monthlyDeclarations: entries.filter(
      (entry) => entry.frequency === 'monthly',
    ).length,
  };
}
/** Neutralise les formules lors d'une ouverture dans un tableur, et échappe séparateurs/guillemets. */
export function csvCell(value: string): string {
  const safe = /^[\s\uFEFF]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function donorEntriesCsv(entries: DonorEntry[]): string {
  const rows = [
    [
      'Référence',
      'Date',
      'Campagne',
      'Montant EUR',
      'Fréquence déclarée',
      'Moyen',
      'État',
    ],
  ];
  for (const entry of entries)
    rows.push([
      entry.id,
      entry.createdAt,
      entry.campaignName,
      entry.amount.toFixed(2).replace('.', ','),
      entry.frequency === 'monthly'
        ? 'Mensuel déclaré (pas une preuve d’abonnement actif)'
        : 'Ponctuel',
      DONATION_METHODS[entry.method],
      DONOR_STATUS[entry.status],
    ]);
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
}
export function donorEntrySummary(entry: DonorEntry): string {
  return [
    'RÉCAPITULATIF DE DON — DOCUMENT INFORMATIF',
    'Ce document n’est pas un reçu fiscal, ni une preuve d’encaissement.',
    `Référence : ${entry.id}`,
    `Campagne : ${entry.campaignName}`,
    `Date : ${new Date(entry.createdAt).toLocaleString('fr-FR')}`,
    `Montant : ${entry.amount.toFixed(2)} EUR`,
    `Moyen : ${DONATION_METHODS[entry.method]}`,
    `Fréquence déclarée : ${entry.frequency === 'monthly' ? 'Mensuelle' : 'Ponctuelle'}`,
    `État : ${DONOR_STATUS[entry.status]}`,
    entry.status === 'simulation'
      ? 'Simulation enregistrée uniquement dans ce navigateur. Aucun paiement réel n’a été effectué par le site.'
      : 'Seul un reçu officiel émis par ASM peut attester une éventuelle déductibilité fiscale.',
    'La fréquence déclarée ne prouve pas l’existence d’un prélèvement récurrent. Contactez ASM pour toute demande de reçu, remboursement ou gestion d’abonnement.',
  ].join('\n');
}
export function downloadDonorFile(
  filename: string,
  content: string,
  type: string,
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
