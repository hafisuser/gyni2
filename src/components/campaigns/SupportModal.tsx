import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';
import { useContent } from '@/components/content/contentContext';
import PaymentMethodsDisplay from '@/components/member/PaymentMethodsDisplay';
import { loadPaymentSettings, type PaymentMethods } from '@/lib/paymentMethods';
import { campaignField, type Campaign } from '@/lib/campaigns';
import { useLanguage } from '@/i18n/LanguageContext';

interface SupportModalProps {
  campaign?: Campaign;
  initialValues?: { name: string; email: string; amount: number; frequency: 'oneTime' | 'monthly' };
  onClose: () => void;
}
type Step = 'don' | 'payment' | 'account' | 'done';
type Method = 'bank' | 'crypto' | 'transfer';
const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm';

export default function SupportModal({ campaign, initialValues, onClose }: SupportModalProps) {
  const { campaigns, loading, error: campaignsError } = useContent();
  const { user, createDonorAccount } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const [campaignId, setCampaignId] = useState<number | null>(campaign?.id ?? null);
  const selectedCampaign = campaigns.find(({item}) => item.id === campaignId)?.item;
  const [amount, setAmount] = useState(String(initialValues?.amount ?? 20));
  const [frequency, setFrequency] = useState<'oneTime' | 'monthly'>(initialValues?.frequency ?? 'oneTime');
  const [name, setName] = useState(initialValues?.name ?? user?.name ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? user?.email ?? '');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<Step>('don');
  const [method, setMethod] = useState<Method | null>(null);
  const [config, setConfig] = useState<PaymentMethods | null>(null);
  const [configError, setConfigError] = useState('');
  const [configLoading, setConfigLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const requestId = useRef<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeSafely = useCallback(() => {
    if (busy) return;
    if (locked && step !== 'done' && !window.confirm('La déclaration n’a pas été confirmée. Vérifiez votre historique avant de recommencer pour éviter un doublon. Fermer ?')) return;
    onClose();
  }, [busy, locked, onClose, step]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeSafely(); }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]') ?? []).filter(el => el.getClientRects().length);
      if (nodes.length && event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes[nodes.length-1].focus(); }
      else if (nodes.length && !event.shiftKey && document.activeElement === nodes[nodes.length-1]) { event.preventDefault(); nodes[0].focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = overflow; previous?.focus(); };
  }, [closeSafely]);
  async function refreshMethods() {
    setConfigLoading(true); setConfigError(''); setConfig(null); setMethod(null);
    try { const result = await loadPaymentSettings(); setConfig(result.config); }
    catch { setConfigError('Impossible de charger les moyens de paiement. Réessayez plus tard ou contactez ASM.'); }
    finally { setConfigLoading(false); }
  }
  function advance() {
    setError('');
    if (!selectedCampaign) return setError('Choisissez une campagne.');
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount) || Number(amount.replace(',','.')) <= 0 || Number(amount.replace(',','.')) > 1000000000) return setError('Saisissez un montant valide en euros, avec deux décimales au maximum.');
    setStep('payment');
    void refreshMethods();
  }
  async function createAccount() {
    setError('');
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 6) return setError('Vérifiez votre nom, votre e-mail et votre mot de passe.');
    setBusy(true);
    try {
      const result = await createDonorAccount({ name, email, password });
      if (!result.ok) return setError(result.error ?? 'Création de compte impossible.');
      setPassword('');
      setMessage(`${result.message ?? 'Suivez les instructions pour accéder à votre compte.'} Aucun don ni déclaration n’a encore été enregistré. Après connexion, vous pourrez déclarer un virement depuis votre espace.`);
      setStep('done');
    } catch { setError('Inscription non confirmée. Réessayez ou contactez ASM.'); }
    finally { setBusy(false); }
  }
  async function declareBank() {
    if (!selectedCampaign || !user || method !== 'bank' || CONTENT_MODE !== 'supabase') return;
    if (!['donateur', 'participant', 'commercial'].includes(user.space)) return setError('La déclaration nécessite un compte donateur, participant ou commercial.');
    if (frequency !== 'oneTime') return setError('La déclaration disponible concerne un virement ponctuel. Elle ne crée pas de prélèvement mensuel ; choisissez « ponctuel » pour continuer.');
    setError(''); setBusy(true); requestId.current ??= crypto.randomUUID(); setLocked(true);
    try {
      const { error: failure } = await getBackendClient().rpc('declare_bank_transfer', { p_id: requestId.current, p_campaign_id: selectedCampaign.id, p_amount: Number(amount.replace(',','.')) });
      if (failure) throw failure;
      setMessage('Intention de virement enregistrée en attente. Aucun paiement n’a été réalisé ni vérifié par le site ; l’administration confirmera après réception.');
      setStep('done');
    } catch { setError('Enregistrement non confirmé. Réessayez sans modifier les données ; vérifiez aussi votre historique avant une nouvelle déclaration.'); }
    finally { setBusy(false); }
  }
  const kinds = [
    { id: 'bank' as const, label: 'Virement bancaire', available: !!config?.bank.enabled },
    { id: 'crypto' as const, label: 'Cryptomonnaies', available: !!config?.cryptos.some(x => x.enabled) },
    { id: 'transfer' as const, label: 'Transfert d’argent rapide', available: !!config?.transfers.some(x => x.enabled) },
  ];
  const stepIndex = step === 'don' ? 0 : step === 'payment' ? 1 : 2;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3" onMouseDown={e => { if (e.target === e.currentTarget) closeSafely(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="donation-modal-title" className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 p-5"><h2 id="donation-modal-title" className="text-xl font-bold">Faites un don</h2><button type="button" onClick={closeSafely} disabled={busy} aria-label="Fermer" className="rounded-full p-2 hover:bg-slate-100"><X size={20}/></button></div>
      <div className="px-5 pt-4 text-sm font-medium text-slate-600">{['Don', 'Paiement', 'Compte'].map((label,index) => <span key={label} className={index === stepIndex ? 'font-bold text-orange-700' : ''}>{index > 0 && '  ·  '}{index+1}. {label}</span>)}</div>
      <div className="overflow-y-auto p-5 space-y-4">
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Ce site ne réalise ni ne vérifie de paiement automatiquement. Les transferts se font en dehors du site ; une déclaration reste en attente jusqu’à vérification par ASM. Aucun prélèvement mensuel n’est mis en place.</p>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {step === 'don' && <div className="space-y-4"><label className="block text-sm font-semibold">{t('support.chooseCampaign')}<select className={field} value={campaignId ?? ''} onChange={e => setCampaignId(e.target.value ? Number(e.target.value) : null)} disabled={locked}><option value="">{loading ? 'Chargement…' : 'Choisir une campagne'}</option>{campaigns.map(({item}) => <option key={item.id} value={item.id}>{campaignField(item.name,lang)}</option>)}</select></label>{campaignsError && <p role="alert" className="text-sm text-red-700">Impossible de charger les campagnes.</p>}
          <label className="block text-sm font-semibold">Montant en euros<input className={field} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={locked}/></label>
          <label className="block text-sm font-semibold">Fréquence souhaitée<select className={field} value={frequency} onChange={e => setFrequency(e.target.value as typeof frequency)} disabled={locked}><option value="oneTime">Ponctuel</option><option value="monthly">Mensuel souhaité — sans prélèvement automatique</option></select></label>
        </div>}
        {step === 'payment' && <div className="space-y-4"><h3 className="font-bold">Choisissez un moyen disponible</h3><p className="text-xs text-slate-600">Avant tout transfert, actualisez et vérifiez les coordonnées publiées.</p><button type="button" disabled={configLoading} onClick={() => void refreshMethods()} className="text-sm text-violet-700 underline disabled:opacity-50">Actualiser les moyens</button>{configError ? <p role="alert" className="text-sm text-red-700">{configError}</p> : !config ? <p role="status" className="text-sm">Chargement des moyens de paiement…</p> : <>{kinds.filter(x => x.available).length === 0 && <p className="text-sm">Aucun moyen n’est publié pour le moment. Contactez ASM.</p>}<div className="flex flex-wrap gap-2">{kinds.filter(x => x.available).map(x => <button key={x.id} type="button" aria-pressed={method === x.id} onClick={() => setMethod(x.id)} className={`rounded-xl border px-4 py-2 text-sm ${method === x.id ? 'border-orange-600 bg-orange-50 font-bold' : 'border-slate-300'}`}>{x.label}</button>)}</div>{method && <PaymentMethodsDisplay config={config} kind={method}/>}</>}</div>}
        {step === 'account' && <div className="space-y-4"><h3 className="font-bold">Compte et suivi</h3>{user ? <><p className="text-sm">Connecté en tant que {user.name}. Votre type de compte reste inchangé.</p>{method === 'bank' ? <p className="text-sm">Vous pouvez déclarer une intention de virement ponctuel. Elle apparaîtra en attente dans votre historique.</p> : <p className="text-sm">Le suivi des transferts crypto et rapides n’est pas encore raccordé. Aucun don ne sera enregistré automatiquement ; contactez ASM pour le suivi.</p>}</> : <><p className="text-sm">Vous avez déjà un compte ? Connectez-vous ; revenez ensuite au formulaire. Sinon, créez un compte donateur. Les données de ce formulaire ne seront pas enregistrées automatiquement.</p><button type="button" onClick={() => { onClose(); navigate('/connexion'); }} className="text-sm font-semibold text-violet-700 underline">Se connecter à un compte existant</button><label className="block text-sm font-semibold">Nom<input className={field} autoComplete="name" value={name} onChange={e => setName(e.target.value)}/></label><label className="block text-sm font-semibold">E-mail<input className={field} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label><label className="block text-sm font-semibold">Mot de passe<input className={field} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}/></label></>}</div>}
        {step === 'done' && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-900">{message}</p>}
      </div>
      <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 p-5">{step !== 'don' && step !== 'done' && <button type="button" disabled={busy || locked} onClick={() => { setError(''); setStep(step === 'account' ? 'payment' : 'don'); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50">Retour</button>}
        {step === 'don' && <button type="button" onClick={advance} className="ml-auto rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Continuer</button>}
        {step === 'payment' && <button type="button" disabled={configLoading || !method || !config || configError !== ''} onClick={() => { setError(''); setStep('account'); }} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">Continuer vers le compte</button>}
        {step === 'account' && !user && <button type="button" disabled={busy} onClick={() => void createAccount()} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Envoi…' : 'Créer mon compte'}</button>}
        {step === 'account' && user && method === 'bank' && <button type="button" disabled={busy} onClick={() => void declareBank()} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Enregistrement…' : locked ? 'Réessayer la déclaration' : 'Déclarer mon intention de virement'}</button>}
        {(step === 'done' || (step === 'account' && user && method !== 'bank')) && <button type="button" onClick={onClose} className="ml-auto rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Fermer</button>}
      </div>
    </div>
  </div>;
}
