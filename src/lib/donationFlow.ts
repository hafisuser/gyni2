/** Valide le montant affiché avant d'ouvrir le formulaire de don. */
export function donationAmount(customOpen: boolean, customAmount: string, planAmount?: number): number | null {
  if (customOpen && !/^\d+(?:\.\d{1,2})?$/.test(customAmount)) return null;
  const amount = customOpen ? Number(customAmount) : planAmount;
  if (!amount || !Number.isFinite(amount) || amount <= 0 || amount > 1000000000) return null;
  return amount;
}
