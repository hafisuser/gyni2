// Brouillon de navigation propre à l'onglet : ni mot de passe ni pièce jointe.
export type DonationDraft = { campaignId: number; amount: number; frequency: 'oneTime' | 'monthly'; createdAt: number };
const KEY = 'asm-donation-resume-v1';
export function saveDonationDraft(draft: DonationDraft): boolean {
  try { sessionStorage.setItem(KEY, JSON.stringify(draft)); return true; } catch { return false; }
}
export function clearDonationDraft(): void { try { sessionStorage.removeItem(KEY); } catch { /* stockage indisponible */ } }
export function takeDonationDraft(now = Date.now()): DonationDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY); if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    if (!Number.isSafeInteger(v.campaignId) || Number(v.campaignId) <= 0 || typeof v.amount !== 'number' || !Number.isFinite(v.amount) || v.amount <= 0 || v.amount > 1000000000 || Math.abs(Math.round(v.amount * 100) - v.amount * 100) > 1e-7 || !['oneTime','monthly'].includes(String(v.frequency)) || typeof v.createdAt !== 'number' || v.createdAt > now || now - v.createdAt > 24 * 60 * 60 * 1000) return null;
    return v as DonationDraft;
  } catch { return null; }
}
