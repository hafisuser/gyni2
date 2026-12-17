/**
 * Configuration des modes de paiement pour le flux « Soutenir le programme »
 * de la page /campagnes.
 *
 * Les valeurs par défaut sont des DONNÉES FICTIVES (pour configurer le
 * processus en attendant les informations réelles). Elles sont stockées dans
 * le localStorage et ne peuvent être modifiées que depuis l'espace admin
 * (« Modes de paiement »). Le visiteur ne voit que le résultat du flux.
 */

const STORAGE_KEY = 'asm-payment-config';

export interface BankTransferConfig {
  enabled: boolean;
  bankName: string;
  accountHolder: string;
  iban: string;
  bic: string;
  instructions: string;
}

export interface CardConfig {
  enabled: boolean;
  provider: string;
  notice: string;
}

export interface CryptoConfig {
  id: string;
  name: string;
  symbol: string;
  address: string;
  network: string;
}

export interface PaymentConfig {
  bankTransfer: BankTransferConfig;
  card: CardConfig;
  cryptos: CryptoConfig[];
}

/** Configuration par défaut — données fictives, à remplacer par l'admin. */
export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  bankTransfer: {
    enabled: true,
    bankName: 'Banque Solidaire',
    accountHolder: 'Amour Solidarité Mondial',
    iban: 'FR76 3000 4000 0300 0000 0000 000',
    bic: 'AGRIFRPP',
    instructions:
      'Effectuez le virement depuis votre banque en indiquant la campagne en libellé. Conservez l’accusé de réception, aucune confirmation automatique n’est envoyée.',
  },
  card: {
    enabled: true,
    provider: 'Passerelle de paiement (à configurer)',
    notice:
      'Formulaire de carte fictif — le paiement réel sera actif dès la configuration de la passerelle bancaire.',
  },
  cryptos: [
    {
      id: 'btc',
      name: 'Bitcoin',
      symbol: 'BTC',
      address: 'bc1qfictiveaddressexample0123456789abcdefgh',
      network: 'Bitcoin',
    },
    {
      id: 'eth',
      name: 'Ethereum',
      symbol: 'ETH',
      address: '0xfictiveaddressexample0123456789abcdef0123456789ab',
      network: 'ERC-20',
    },
    {
      id: 'usdt',
      name: 'Tether',
      symbol: 'USDT',
      address: '0xfictiveusdtaddressexample0123456789abcdef0123456789ab',
      network: 'ERC-20',
    },
  ],
};

/** Lit la configuration (renvoie la config par défaut si absente/invalide). */
export function getPaymentConfig(): PaymentConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredCloneSafe(DEFAULT_PAYMENT_CONFIG);
    const parsed = JSON.parse(raw) as PaymentConfig;
    // Remplissage par défaut pour toute clé manquante (tolérance)
    return {
      bankTransfer: { ...DEFAULT_PAYMENT_CONFIG.bankTransfer, ...parsed.bankTransfer },
      card: { ...DEFAULT_PAYMENT_CONFIG.card, ...parsed.card },
      cryptos: Array.isArray(parsed.cryptos) ? parsed.cryptos : DEFAULT_PAYMENT_CONFIG.cryptos,
    };
  } catch {
    return structuredCloneSafe(DEFAULT_PAYMENT_CONFIG);
  }
}

/** Sauvegarde la configuration (appelée depuis l'espace admin). */
export function savePaymentConfig(config: PaymentConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // localStorage inaccessible — ignore
  }
}

/** Réinitialise la configuration par défaut. */
export function resetPaymentConfig(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PAYMENT_CONFIG));
  } catch {
    // ignore
  }
}

function structuredCloneSafe<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}
