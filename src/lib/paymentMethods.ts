import { CONTENT_MODE, getBackendClient } from './backend';

export type BankMethod = { enabled: boolean; bankName: string; accountHolder: string; iban: string; bic: string; instructions: string };
export type CryptoMethod = { id: string; enabled: boolean; name: string; symbol: string; network: string; address: string };
export type FastTransferMethod = { id: string; enabled: boolean; provider: string; recipient: string; instructions: string };
export type PaymentMethods = { bank: BankMethod; cryptos: CryptoMethod[]; transfers: FastTransferMethod[] };
export type PaymentSettings = { revision: number; config: PaymentMethods };

export function emptyPaymentMethods(): PaymentMethods {
  return { bank: { enabled: false, bankName: '', accountHolder: '', iban: '', bic: '', instructions: '' }, cryptos: [], transfers: [] };
}
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
function hasStrings(obj: Record<string, unknown>, keys: string[]) { return keys.every(key => typeof obj[key] === 'string'); }
export function parsePaymentSettings(value: unknown): PaymentSettings {
  if (!isObject(value) || !Number.isSafeInteger(value.revision) || (value.revision as number) < 0 || !isObject(value.config)) throw new Error('Configuration de paiement invalide.');
  const config = value.config;
  if (!isObject(config.bank) || typeof config.bank.enabled !== 'boolean' || !hasStrings(config.bank, ['bankName','accountHolder','iban','bic','instructions']) || !Array.isArray(config.cryptos) || !Array.isArray(config.transfers)) throw new Error('Configuration de paiement invalide.');
  if (!config.cryptos.every((item: unknown) => isObject(item) && typeof item.enabled === 'boolean' && hasStrings(item,['id','name','symbol','network','address'])) || !config.transfers.every((item: unknown) => isObject(item) && typeof item.enabled === 'boolean' && hasStrings(item,['id','provider','recipient','instructions']))) throw new Error('Configuration de paiement invalide.');
  return value as PaymentSettings;
}
export function validIban(input: string): boolean {
  const iban = input.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || iban.length > 34) return false;
  const rotated = iban.slice(4) + iban.slice(0,4);
  let remainder = 0;
  for (const char of rotated) {
    const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0)-55) : char;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}
export function paymentConfigError(config: PaymentMethods): string | null {
  const b = config.bank;
  if (b.enabled && (!b.bankName.trim() || !b.accountHolder.trim() || !validIban(b.iban) || (b.bic.trim() && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(b.bic.trim().toUpperCase())))) return 'Pour activer le virement, renseignez la banque, le titulaire et un IBAN valide ; vérifiez aussi le BIC.';
  if (config.cryptos.some(c => c.enabled && (!c.name.trim() || !c.symbol.trim() || !c.network.trim() || !c.address.trim()))) return 'Pour chaque crypto activée, renseignez le nom, le symbole, le réseau et l’adresse publique.';
  if (config.transfers.some(c => c.enabled && (!c.provider.trim() || !c.recipient.trim() || !c.instructions.trim()))) return 'Pour chaque transfert rapide activé, renseignez le prestataire, le bénéficiaire et les instructions.';
  return null;
}
export async function loadPaymentSettings(): Promise<PaymentSettings> {
  if (CONTENT_MODE !== 'supabase') throw new Error('La configuration partagée nécessite la base de données.');
  const { data, error } = await getBackendClient().rpc('get_payment_settings');
  if (error) throw new Error('Impossible de charger les moyens de paiement. Vérifiez la base et sa migration.');
  return parsePaymentSettings(data);
}
export async function savePaymentSettings(config: PaymentMethods, revision: number): Promise<number> {
  const invalid = paymentConfigError(config); if (invalid) throw new Error(invalid);
  if (CONTENT_MODE !== 'supabase') throw new Error('La configuration partagée nécessite la base de données.');
  const { data, error } = await getBackendClient().rpc('save_payment_settings', { p_config: config, p_expected_revision: revision });
  if (error) {
    if (error.message?.includes('revision_conflict')) throw new Error('Cette configuration a changé ailleurs. Rechargez-la avant de réessayer.');
    throw new Error('Enregistrement non confirmé. Vérifiez les champs, la connexion et vos droits administrateur.');
  }
  if (!Number.isSafeInteger(data)) throw new Error('Enregistrement non confirmé. Rechargez la configuration avant de réessayer.');
  return data;
}
