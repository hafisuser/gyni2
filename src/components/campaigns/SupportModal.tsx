import { CONTENT_MODE } from '@/lib/backend';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Banknote,
  CreditCard,
  Coins,
  Copy,
  Check,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Paperclip,
  FileText,
  XCircle,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { sendAccountConfirmationEmail } from '@/lib/mail';
import { getPaymentConfig, type PaymentConfig } from '@/lib/paymentConfig';
import { campaignField, type Campaign } from '@/lib/campaigns';
import {
  addDonation,
  linkDonationsToUser,
  type DonationMethod,
} from '@/lib/donations';
import { useLanguage } from '@/i18n/LanguageContext';
import { useContent } from '@/components/content/contentContext';

/* -------------------------------------------------------------------------- */
/*  Flux « Soutenir le programme » :                                             */
/*  1. Don (infos du don) → 2. Paiement → 3. Inscription (compte créé après   */
/*  la confirmation du paiement) → 4. Succès. La donation est automatiquement */
/*  enregistrée dans le compte donateur. Données de paiement fictives.       */
/* -------------------------------------------------------------------------- */
const INK = '#1B1A1B';
const ORANGE = '#FC640F';

type Step = 'donate' | 'method' | 'details' | 'register' | 'done';
type Method = DonationMethod;

interface SupportModalProps {
  campaign?: Campaign;
  initialValues?: { name: string; email: string; amount: number; frequency: 'oneTime' | 'monthly' };
  onClose: () => void;
}

/** Étape principale (3 étapes de progression). */
function stageOf(step: Step): number {
  if (step === 'donate') return 0;
  if (step === 'method' || step === 'details') return 1;
  return 2; // register | done
}

export default function SupportModal({ campaign, initialValues, onClose }: SupportModalProps) {
  const { campaigns, loading: campaignsLoading, error: campaignsError } = useContent();
  const [campaignId, setCampaignId] = useState<number | null>(campaign?.id ?? null);
  const selectedCampaign = campaigns.find(({ item }) => item.id === campaignId)?.item;
  const { user, createDonorAccount } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const modal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key === 'Tab') {
        const elements = Array.from(
          modal.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
          ) ?? [],
        ).filter((element) => element.getClientRects().length);
        const first = elements[0],
          last = elements[elements.length - 1];
        if (!first) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keyboard);
      previous?.focus();
    };
  }, [onClose]);
  const config: PaymentConfig = getPaymentConfig();

  const [step, setStep] = useState<Step>('donate');
  const [name, setName] = useState(initialValues?.name ?? user?.name ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? user?.email ?? '');
  const [amount, setAmount] = useState(String(initialValues?.amount ?? 20));
  const [frequency, setFrequency] = useState<'oneTime' | 'monthly'>(initialValues?.frequency ?? 'oneTime');
  const [method, setMethod] = useState<Method>('virement');
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState(false);
  const [password, setPassword] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [paying, setPaying] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  /* Preuve de confirmation : fichier image ou PDF requis avant validation. */
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofName, setProofName] = useState('');
  const [proofError, setProofError] = useState('');
  /* Le compte a-t-il été créé durant ce flux (pour le message de succès). */
  const [accountCreated, setAccountCreated] = useState(false);
  /* Message adapté quand la création aboutit à une demande en attente de validation. */
  const [pendingMessage, setPendingMessage] = useState('');

  const campaignName = selectedCampaign ? campaignField(selectedCampaign.name, lang) : t('support.generalTitle');

  const availableMethods: {
    key: Method;
    label: string;
    icon: typeof Banknote;
    enabled: boolean;
  }[] = [
    {
      key: 'virement',
      label: t('support.method.virement'),
      icon: Banknote,
      enabled: CONTENT_MODE === 'local' && config.bankTransfer.enabled,
    },
    {
      key: 'card',
      label: t('support.method.card'),
      icon: CreditCard,
      enabled: CONTENT_MODE === 'local' && config.card.enabled,
    },
    {
      key: 'crypto',
      label: t('support.method.crypto'),
      icon: Coins,
      enabled: CONTENT_MODE === 'local' && config.cryptos.length > 0,
    },
  ];

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // clipboard inaccessible — ignore
    }
  };

  /** Étape 1 : valide les infos du don (pas de compte encore). */
  const handleDonate = () => {
    setError('');
    const amt = Number(amount);
    if (!selectedCampaign) return setError(t('support.selectCampaignError'));
    if (!name.trim()) return setError(t('support.err.nom'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError(t('support.err.email'));
    if (!Number.isFinite(amt) || amt <= 0 || amt > 1000000000)
      return setError(t('support.err.montant'));
    setStep('method');
  };

  /** Étape 3 : crée le compte donateur (ou la demande à valider en distant). */
  const handleCreateAccount = async () => {
    setError('');
    if (password.length < 6) return setError(t('support.err.password'));
    setRegistering(true);
    const res = await createDonorAccount({ name, email, password });
    if (!res.ok) {
      setRegistering(false);
      return setError(res.error ?? t('support.err.compte'));
    }
    if (res.pending) {
      // Mode distant : demande enregistrée, pas de session ouverte.
      setRegistering(false);
      setPendingMessage(res.message ?? '');
      setAccountCreated(true);
      setStep('done');
      return;
    }
    // Rattache la donation au compte créé (liaison par email)
    try {
      if (res.user) linkDonationsToUser(email, res.user.id);
    } catch (error) {
      setRegistering(false);
      setError(
        error instanceof Error
          ? error.message
          : 'Rattachement des dons impossible.',
      );
      return;
    }
    await sendAccountConfirmationEmail({
      email,
      name,
      amount: parseFloat(amount),
      frequency: frequency === 'monthly' ? 'mensuel' : 'ponctuel',
    });
    setRegistering(false);
    setAccountCreated(true);
    setStep('done');
  };

  /** Enregistre une simulation locale uniquement ; aucun encaissement n'est effectué. */
  const handlePay = () => {
    if (paying) return;
    setError('');
    if (!selectedCampaign) { setError(t('support.selectCampaignError')); return; }
    if (CONTENT_MODE !== 'local') {
      setError(
        'Les paiements réels ne sont pas encore raccordés. Contactez ASM ; aucun don n’a été enregistré.',
      );
      return;
    }
    if (!proofFile) {
      setProofError(t('support.err.preuve'));
      return;
    }
    const amt = Number(amount);
    if (
      !availableMethods.some(
        (option) => option.enabled && option.key === method,
      )
    ) {
      setError('Ce moyen n’est plus disponible. Choisissez une autre méthode.');
      return;
    }
    setPaying(true);
    try {
      addDonation({
        userId: user?.id ?? '',
        email: user?.space === 'donateur' ? user.email : email,
        campaignId: selectedCampaign.id,
        campaignName,
        amount: amt,
        frequency,
        method,
      });
      if (user) {
        setAccountCreated(false);
        setStep('done');
      } else setStep('register');
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Enregistrement local impossible.',
      );
    } finally {
      setPaying(false);
    }
  };

  const stageIndex = stageOf(step);
  const stageLabels = [
    t('support.step.don'),
    t('support.step.paiement'),
    t('support.step.compte'),
  ];

  const methodLabel =
    method === 'card'
      ? t('support.parCarte')
      : method === 'virement'
        ? t('support.parVirement')
        : t('support.enCrypto');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-6"
      >
        <motion.div
          ref={modal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-dialog-title"
          initial={{ y: 70, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 70, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.215, 0.61, 0.355, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-[560px] bg-white rounded-t-[28px] sm:rounded-[20px] overflow-hidden shadow-2xl max-h-[92vh] flex flex-col"
        >
          {/* En-tête */}
          <div className="flex items-center justify-between px-6 sm:px-7 py-5 border-b border-[#1B1A1B]/10">
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#FC640F]">
                {t('support.soutenir')}
              </span>
              <h3
                id="support-dialog-title"
                className="font-['Bebas_Neue'] text-[26px] leading-none tracking-[-0.5px] text-[#1B1A1B] mt-1"
              >
                {campaignName}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('support.fermer')}
              className="w-9 h-9 rounded-full bg-[#1B1A1B]/5 flex items-center justify-center text-[#1B1A1B] hover:bg-[#1B1A1B]/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p
            role="note"
            className="mx-6 my-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950"
          >
            {CONTENT_MODE === 'local'
              ? 'Démonstration : aucun débit, virement ni prélèvement automatique n’est effectué par ce site. Utilisez uniquement des informations et justificatifs fictifs. Le choix mensuel n’active aucun abonnement.'
              : 'Paiement réel non raccordé : aucun don ne peut être confirmé ici. Contactez ASM via votre messagerie.'}
          </p>
          {error && (
            <p
              role="alert"
              className="mx-6 mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          {/* Étape progress */}
          <div className="px-6 sm:px-7 py-3 flex items-center gap-2">
            {stageLabels.map((label, i) => (
              <div key={label} className="flex items-center gap-2 flex-1">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-semibold transition-colors shrink-0"
                  style={{
                    backgroundColor: stageIndex >= i ? ORANGE : '#F0F0F2',
                    color: stageIndex >= i ? '#fff' : 'rgba(27,26,27,0.6)',
                  }}
                >
                  {stageIndex > i ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span
                  className="text-[12px] font-medium whitespace-nowrap"
                  style={{
                    color: stageIndex >= i ? INK : 'rgba(27,26,27,0.5)',
                  }}
                >
                  {label}
                </span>
                {i < 2 && <div className="h-px flex-1 bg-[#1B1A1B]/10" />}
              </div>
            ))}
          </div>

          {/* Corps */}
          <div className="flex-1 overflow-y-auto px-6 sm:px-7 py-6 flex flex-col gap-5">
            <AnimatePresence mode="wait">
              {/* ---------- ÉTAPE 1 : DON ---------- */}
              {step === 'donate' && (
                <motion.div
                  key="donate"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <h4 className="text-[18px] font-bold text-[#1B1A1B] mb-1">
                      {t('support.donTitre')}
                    </h4>
                    <p className="text-[14px] text-[#1B1A1B]/70">
                      {t('support.donSubtitle')}
                    </p>
                  </div>

                  <p role="note" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
                    {CONTENT_MODE === 'local' ? t('support.coordonneesFictives') : t('support.paymentUnavailable')}
                  </p>

                  {(!campaign || !selectedCampaign) && (
                    <Field label={t('support.chooseCampaign')}>
                      <select value={campaignId ?? ''} onChange={(e) => setCampaignId(e.target.value ? Number(e.target.value) : null)} className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B]">
                        <option value="">{campaignsLoading ? t('support.campaignLoading') : t('support.chooseCampaign')}</option>
                        {campaigns.map(({ item }) => <option key={item.id} value={item.id}>{campaignField(item.name, lang)}</option>)}
                      </select>
                      {campaignsError && <p role="alert" className="mt-2 text-sm text-red-700">{campaignsError}</p>}
                    </Field>
                  )}
                  <Field label={t('support.nom')}>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('support.nomExemple')}
                      className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                    />
                  </Field>

                  <Field label={t('support.email')}>
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('support.emailExemple')}
                      type="email"
                      className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t('support.montant')}>
                      <input
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        inputMode="numeric"
                        className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                      />
                    </Field>
                    <Field label={t('support.frequence')}>
                      <select
                        value={frequency}
                        onChange={(e) =>
                          setFrequency(e.target.value as 'oneTime' | 'monthly')
                        }
                        className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors cursor-pointer"
                      >
                        <option value="oneTime">
                          {t('support.donPonctuel')}
                        </option>
                        <option value="monthly">
                          {t('support.donMensuel')}
                        </option>
                      </select>
                    </Field>
                  </div>

                  {error && (
                    <div className="text-[13px] text-red-600 rounded-[12px] bg-red-50 px-4 py-2.5">
                      {error}
                    </div>
                  )}
                </motion.div>
              )}

              {/* ---------- ÉTAPE 2 : CHOIX DU MODE DE PAIEMENT ---------- */}
              {step === 'method' && (
                <motion.div
                  key="method"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-4"
                >
                  <div>
                    <h4 className="text-[18px] font-bold text-[#1B1A1B] mb-1">
                      {t('support.choisirMode')}
                    </h4>
                    <p className="text-[14px] text-[#1B1A1B]/70">
                      {CONTENT_MODE === 'local' ? t('support.coordonneesFictives') : t('support.paymentUnavailable')}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    {availableMethods
                      .filter((m) => m.enabled)
                      .map((m) => {
                        const Icon = m.icon;
                        const selected = method === m.key;
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => setMethod(m.key)}
                            className={`flex items-center gap-4 p-4 rounded-[16px] border-2 transition-all cursor-pointer text-left ${
                              selected
                                ? 'border-[#FC640F] bg-[#FC640F]/10 shadow-[0_0_0_3px_rgba(252,100,15,0.12)]'
                                : 'border-[#1B1A1B]/10 bg-white hover:border-[#FC640F] hover:bg-[#FC640F]/5'
                            }`}
                          >
                            <div
                              className="w-11 h-11 rounded-[12px] flex items-center justify-center text-white shrink-0 transition-colors"
                              style={{
                                backgroundColor: selected ? ORANGE : INK,
                              }}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <span
                              className={`text-[16px] font-semibold flex-1 transition-colors ${
                                selected ? 'text-[#FC640F]' : 'text-[#1B1A1B]'
                              }`}
                            >
                              {m.label}
                            </span>
                            {selected ? (
                              <Check className="w-4 h-4 text-[#FC640F]" />
                            ) : (
                              <ArrowRight className="w-4 h-4 text-[#1B1A1B]/40" />
                            )}
                          </button>
                        );
                      })}
                  </div>
                </motion.div>
              )}

              {/* ---------- ÉTAPE 3 : DÉTAILS DU MODE ---------- */}
              {step === 'details' && (
                <motion.div
                  key="details"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-4"
                >
                  {/* VIRMENT */}
                  {method === 'virement' && (
                    <>
                      <h4 className="text-[18px] font-bold text-[#1B1A1B] flex items-center gap-2">
                        <Banknote className="w-5 h-5 text-[#FC640F]" />{' '}
                        {t('support.method.virement')}
                      </h4>
                      <DetailRow
                        label={t('support.banque')}
                        value={config.bankTransfer.bankName}
                      />
                      <DetailRow
                        label={t('support.titulaire')}
                        value={config.bankTransfer.accountHolder}
                      />
                      <DetailRow
                        label={t('support.iban')}
                        value={config.bankTransfer.iban}
                        copyable
                        copied={copied === 'iban'}
                        onCopy={() =>
                          copyText(config.bankTransfer.iban, 'iban')
                        }
                      />
                      <DetailRow
                        label={t('support.bic')}
                        value={config.bankTransfer.bic}
                        copyable
                        copied={copied === 'bic'}
                        onCopy={() => copyText(config.bankTransfer.bic, 'bic')}
                      />
                      <div className="rounded-[12px] bg-[#1B1A1B]/5 px-4 py-3 text-[13px] leading-relaxed text-[#1B1A1B]/80">
                        {config.bankTransfer.instructions}
                      </div>
                    </>
                  )}

                  {/* CARTE */}
                  {method === 'card' && (
                    <>
                      <h4 className="text-[18px] font-bold text-[#1B1A1B] flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-[#FC640F]" />{' '}
                        {t('support.paiementCarte')}
                      </h4>
                      <div className="rounded-[12px] bg-[#FC640F]/10 px-4 py-3 flex items-start gap-2 text-[13px] text-[#1B1A1B]/80">
                        <ShieldCheck className="w-4 h-4 text-[#FC640F] shrink-0 mt-0.5" />
                        <span>{config.card.notice}</span>
                      </div>
                      <p className="text-[13px] text-[#1B1A1B]/60">
                        {t('support.passerelle')} :{' '}
                        <span className="font-semibold text-[#1B1A1B]">
                          {config.card.provider}
                        </span>
                      </p>
                      <Field label={t('support.numeroCarte')}>
                        <input
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder={t('support.carteExemple')}
                          inputMode="numeric"
                          className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] tracking-[0.1em] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                        />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label={t('support.expiration')}>
                          <input
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder={t('support.expirationExemple')}
                            className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                          />
                        </Field>
                        <Field label={t('support.cvv')}>
                          <input
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            placeholder={t('support.cvvExemple')}
                            inputMode="numeric"
                            className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                          />
                        </Field>
                      </div>
                    </>
                  )}

                  {/* CRYPTO */}
                  {method === 'crypto' && (
                    <>
                      <h4 className="text-[18px] font-bold text-[#1B1A1B] flex items-center gap-2">
                        <Coins className="w-5 h-5 text-[#FC640F]" />{' '}
                        {t('support.method.crypto')}
                      </h4>
                      <p className="text-[13px] text-[#1B1A1B]/60">
                        {t('support.cryptoInstruction')}
                      </p>
                      <div className="flex flex-col gap-3">
                        {config.cryptos.map((c) => (
                          <div
                            key={c.id}
                            className="p-4 rounded-[16px] border border-[#1B1A1B]/10 bg-[#1B1A1B]/[0.02]"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white text-[12px] font-bold"
                                  style={{ backgroundColor: INK }}
                                >
                                  {c.symbol.charAt(0)}
                                </div>
                                <div className="flex flex-col leading-tight">
                                  <span className="text-[14px] font-semibold text-[#1B1A1B]">
                                    {c.name} ({c.symbol})
                                  </span>
                                  <span className="text-[11px] text-[#1B1A1B]/50">
                                    {c.network}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyText(c.address, c.id)}
                                className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[12px] font-semibold border border-[#1B1A1B]/15 hover:border-[#FC640F] hover:text-[#FC640F] transition-colors cursor-pointer"
                              >
                                {copied === c.id ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                {copied === c.id
                                  ? t('support.copie')
                                  : t('support.copier')}
                              </button>
                            </div>
                            <code className="block text-[12px] font-mono text-[#1B1A1B]/70 break-all bg-[#1B1A1B]/5 rounded-[8px] px-3 py-2">
                              {c.address}
                            </code>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* ---------- PREUVE DE CONFIRMATION (requise) ---------- */}
                  <div className="rounded-[16px] border-2 border-dashed border-[#FC640F]/40 bg-[#FC640F]/5 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Paperclip className="w-4 h-4 text-[#FC640F]" />
                      <h4 className="text-[15px] font-bold text-[#1B1A1B]">
                        {t('support.preuveTitre')}
                      </h4>
                      <span className="ml-auto text-[11px] font-medium text-[#FC640F] uppercase tracking-wide">
                        {t('support.preuveObligatoire')}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#1B1A1B]/70 mb-3">
                      {CONTENT_MODE === 'local'
                        ? 'Pour tester le parcours, choisissez uniquement un fichier fictif. Il ne sera ni transmis ni conservé dans votre historique. Aucun contrôle de paiement ne sera effectué.'
                        : t('support.preuveDescription')}
                    </p>

                    {proofFile ? (
                      <div className="flex items-center gap-3 rounded-[12px] bg-white border border-[#FC640F]/30 px-3 py-2.5">
                        <div
                          className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: ORANGE }}
                        >
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-medium text-[#1B1A1B] truncate">
                            {proofName}
                          </p>
                          <p className="text-[11px] text-[#1B1A1B]/50">
                            {t('support.preuveAttachee')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProofFile(null);
                            setProofName('');
                            setProofError('');
                          }}
                          className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#9CA3AF] hover:bg-[#1B1A1B]/5 hover:text-[#EF4444] transition-colors"
                          aria-label={t('support.preuveRetirer')}
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="block cursor-pointer">
                        <input
                          type="file"
                          aria-label="Justificatif fictif pour la simulation"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            setProofError('');
                            if (!file) return;
                            if (file.size > 5 * 1024 * 1024) {
                              setProofError(
                                'Le fichier fictif doit peser au maximum 5 Mo.',
                              );
                              return;
                            }
                            const isImg = [
                              'image/jpeg',
                              'image/png',
                              'image/webp',
                            ].includes(file.type);
                            const isPdf =
                              file.type === 'application/pdf' ||
                              /\.pdf$/i.test(file.name);
                            if (!isImg && !isPdf) {
                              setProofError(t('support.preuveErreurFormat'));
                              setProofFile(null);
                              setProofName('');
                              return;
                            }
                            setProofFile(file);
                            setProofName(file.name);
                          }}
                          className="sr-only"
                        />
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-[12px] bg-white border border-[#1B1A1B]/15 px-4 py-6 text-center hover:border-[#FC640F] transition-colors">
                          <Paperclip className="w-5 h-5 text-[#FC640F]" />
                          <span className="text-[13px] font-semibold text-[#1B1A1B]">
                            {t('support.preuveJoindre')}
                          </span>
                          <span className="text-[11px] text-[#1B1A1B]/50">
                            {t('support.preuveFormats')}
                          </span>
                        </div>
                      </label>
                    )}

                    {proofError && (
                      <p className="mt-2 text-[12px] text-red-600 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" />
                        {proofError}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {/* ---------- ÉTAPE 4 : INSCRIPTION (après paiement) ---------- */}
              {step === 'register' && (
                <motion.div
                  key="register"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <h4 className="text-[18px] font-bold text-[#1B1A1B] mb-1">
                      {t('support.creerCompte')}
                    </h4>
                    <p className="text-[14px] text-[#1B1A1B]/70">
                      {t('support.registerSubtitle')}
                    </p>
                  </div>

                  {/* Résumé du don enregistré */}
                  <div className="rounded-[12px] bg-[#FC640F]/8 border border-[#FC640F]/20 px-4 py-3 flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-[10px] flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: ORANGE }}
                    >
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col leading-tight min-w-0">
                      <span className="text-[13px] font-semibold text-[#1B1A1B]">
                        {t('support.donDetails', {
                          amount: `${parseFloat(amount).toLocaleString()} €`,
                          campaign: campaignName,
                        })}
                      </span>
                      <span className="text-[11px] text-[#1B1A1B]/60">
                        {t('support.donEnregistrePending')}
                      </span>
                    </div>
                  </div>

                  <Field label={t('support.nom')}>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                    />
                  </Field>

                  <Field label={t('support.email')}>
                    <input
                      value={email}
                      readOnly
                      className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-[#F7F7F8] px-4 py-3 text-[15px] text-[#1B1A1B]/70 outline-none cursor-not-allowed"
                    />
                    <span className="text-[11px] text-[#1B1A1B]/50">
                      {t('support.emailLockedNote')}
                    </span>
                  </Field>

                  <Field label={t('support.register.password')}>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full rounded-[12px] border border-[#1B1A1B]/15 bg-white px-4 py-3 text-[15px] text-[#1B1A1B] outline-none focus:border-[#FC640F] transition-colors"
                    />
                  </Field>

                  {error && (
                    <div className="text-[13px] text-red-600 rounded-[12px] bg-red-50 px-4 py-2.5">
                      {error}
                    </div>
                  )}
                </motion.div>
              )}

              {/* ---------- ÉTAPE 5 : SUCCÈS ---------- */}
              {step === 'done' && (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-4 py-6 text-center"
                >
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center text-white"
                    style={{ backgroundColor: ORANGE }}
                  >
                    <Check className="w-8 h-8" />
                  </div>
                  <h4 className="font-['Bebas_Neue'] text-[32px] leading-none text-[#1B1A1B]">
                    {t('support.merciSoutien')}
                  </h4>
                  {accountCreated && (
                    <p className="text-[14px] font-semibold text-[#1B1A1B]">
                      {pendingMessage || t('support.done.compteCree')}
                    </p>
                  )}
                  <p className="text-[14px] text-[#1B1A1B]/70 max-w-[380px] leading-relaxed">
                    Simulation de don enregistrée sur cet appareil. Aucun
                    paiement réel n’a été effectué ni vérifié.
                  </p>

                  {/* Récapitulatif du don */}
                  <div className="w-full rounded-[12px] bg-[#1B1A1B]/5 px-4 py-3 flex flex-col gap-1.5">
                    <span className="text-[13px] font-semibold text-[#1B1A1B]">
                      {t('support.donDetails', {
                        amount: `${parseFloat(amount).toLocaleString()} €`,
                        campaign: campaignName,
                      })}
                    </span>
                    <span className="text-[12px] text-[#1B1A1B]/60">
                      {t('support.donMethode', { method: methodLabel })}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Pied : boutons */}
          <div className="px-6 sm:px-7 py-5 border-t border-[#1B1A1B]/10 flex gap-3">
            {step !== 'done' && (
              <>
                {step !== 'donate' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (step === 'register') setStep('details');
                      else if (step === 'details') setStep('method');
                      else if (step === 'method') setStep('donate');
                    }}
                    className="px-5 py-3 rounded-[12px] border border-[#1B1A1B]/15 text-[15px] font-semibold text-[#1B1A1B] hover:bg-[#1B1A1B]/5 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> {t('support.retour')}
                  </button>
                )}
                <div className="flex-1" />
                {step === 'donate' && (
                  <button
                    type="button"
                    onClick={handleDonate}
                    className="flex-1 px-5 py-3 rounded-[12px] text-[15px] font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                    style={{ backgroundColor: INK }}
                  >
                    {t('support.continuer')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {step === 'method' && (
                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    disabled={
                      !availableMethods.some(
                        (option) => option.enabled && option.key === method,
                      )
                    }
                    className="flex-1 px-5 py-3 rounded-[12px] text-[15px] font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                    style={{ backgroundColor: ORANGE }}
                  >
                    {t('support.continuer')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {step === 'details' && (
                  <button
                    type="button"
                    onClick={handlePay}
                    disabled={
                      CONTENT_MODE !== 'local' ||
                      paying ||
                      !proofFile ||
                      (method === 'card' &&
                        (!cardNumber || !cardExpiry || !cardCvv))
                    }
                    title={!proofFile ? t('support.preuveRequise') : undefined}
                    className="flex-1 px-5 py-3 rounded-[12px] text-[15px] font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ backgroundColor: ORANGE }}
                  >
                    {paying
                      ? t('support.traitement')
                      : 'Enregistrer la simulation'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {step === 'register' && (
                  <button
                    type="button"
                    onClick={handleCreateAccount}
                    disabled={registering}
                    className="flex-1 px-5 py-3 rounded-[12px] text-[15px] font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    style={{ backgroundColor: ORANGE }}
                  >
                    {registering
                      ? t('support.register.submitting')
                      : t('support.register.submit')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </>
            )}
            {step === 'done' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/donateur');
                  }}
                  className="flex-1 px-5 py-3 rounded-[12px] text-[15px] font-semibold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                  style={{ backgroundColor: ORANGE }}
                >
                  {t('support.done.acceder')}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-[12px] text-[15px] font-semibold text-[#1B1A1B] cursor-pointer inline-flex items-center justify-center transition-colors border border-[#1B1A1B]/15 hover:bg-[#1B1A1B]/5"
                >
                  {t('support.fermer')}
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Ligne « label / valeur » avec copie optionnelle. */
function DetailRow({
  label,
  value,
  copyable,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copyable?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[13px] font-medium text-[#1B1A1B]/60 whitespace-nowrap">
        {label}
      </span>
      <div className="flex items-center gap-2 min-w-0">
        <code className="text-[14px] font-mono text-[#1B1A1B] overflow-hidden text-ellipsis whitespace-nowrap">
          {value}
        </code>
        {copyable && onCopy && (
          <button
            type="button"
            onClick={onCopy}
            aria-label={t('support.copierLabel', { label })}
            className="w-8 h-8 rounded-[10px] border border-[#1B1A1B]/15 flex items-center justify-center text-[#1B1A1B] hover:border-[#FC640F] hover:text-[#FC640F] transition-colors cursor-pointer shrink-0"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#FC640F]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** Champ label + input. */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-[#1B1A1B]/70">{label}</span>
      {children}
    </label>
  );
}
