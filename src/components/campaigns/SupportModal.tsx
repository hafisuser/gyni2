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
import { SUPPORT_ACCEPT, safeSupportFilename, validateSupportFile } from '@/lib/supportRequest.mjs';
import { clearDonationDraft, saveDonationDraft, type DonationDraft } from '@/lib/donationResume';

interface SupportModalProps {
  campaign?: Campaign;
  initialValues?: { name: string; email: string; amount: number; frequency: 'oneTime' | 'monthly' };
  resumeDraft?: DonationDraft;
  onClose: () => void;
}
type Step = 'don' | 'account' | 'payment' | 'proof' | 'done';
type Method = 'bank' | 'crypto' | 'transfer';
const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm';
type ProofPayload = { p_id: string; p_campaign_id: number; p_amount: number; p_method: string; p_payment_details: string; p_filename: string; p_media_type: string; p_content: string };

export default function SupportModal({ campaign, initialValues, resumeDraft, onClose }: SupportModalProps) {
  const { campaigns, loading, error: campaignsError } = useContent();
  const { user, createDonorAccount } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const [campaignId, setCampaignId] = useState<number | null>(resumeDraft?.campaignId ?? campaign?.id ?? null);
  const selectedCampaign = campaigns.find(({item}) => item.id === campaignId)?.item;
  const [amount, setAmount] = useState(String(resumeDraft?.amount ?? initialValues?.amount ?? 20));
  const [frequency, setFrequency] = useState<'oneTime' | 'monthly'>(resumeDraft?.frequency ?? initialValues?.frequency ?? 'oneTime');
  const [name, setName] = useState(initialValues?.name ?? user?.name ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? user?.email ?? '');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<Step>(resumeDraft && user ? 'payment' : 'don');
  const [method, setMethod] = useState<Method | null>(null);
  const [optionId, setOptionId] = useState('');
  const [config, setConfig] = useState<PaymentMethods | null>(null);
  const [configError, setConfigError] = useState('');
  const [configLoading, setConfigLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const payload = useRef<ProofPayload | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeSafely = useCallback(() => {
    if (busy) return;
    if (locked && step !== 'done' && !window.confirm('L’envoi n’a pas été confirmé. Vérifiez votre historique avant de recommencer pour éviter un doublon. Fermer ?')) return;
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
  const refreshMethods = useCallback(async () => {
    setConfigLoading(true); setConfigError(''); setConfig(null); setMethod(null); setOptionId('');
    try { const result = await loadPaymentSettings(); setConfig(result.config); }
    catch { setConfigError('Impossible de charger les moyens de paiement. Réessayez plus tard ou contactez ASM.'); }
    finally { setConfigLoading(false); }
  }, []);
  useEffect(() => { if (resumeDraft && user) void refreshMethods(); }, [resumeDraft, user, refreshMethods]);
  const draft = (): DonationDraft => ({ campaignId: campaignId!, amount: Number(amount.replace(',','.')), frequency, createdAt: Date.now() });
  function advance() {
    setError('');
    if (!selectedCampaign) return setError('Choisissez une campagne.');
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount) || Number(amount.replace(',','.')) <= 0 || Number(amount.replace(',','.')) > 1000000000) return setError('Saisissez un montant valide en euros, avec deux décimales au maximum.');
    if (CONTENT_MODE !== 'supabase') return setError('Ce parcours nécessite la base partagée ; aucun transfert ni justificatif ne sera enregistré en mode local.');
    if (!user) { setStep('account'); return; }
    if (!['donateur','participant','commercial'].includes(user.space)) return setError('Utilisez un compte donateur, participant ou commercial.');
    setStep('payment'); void refreshMethods();
  }
  async function createAccount() {
    setError('');
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 6) return setError('Vérifiez votre nom, votre e-mail et votre mot de passe.');
    if (!saveDonationDraft(draft())) return setError('Impossible de conserver le parcours dans cet onglet. Autorisez le stockage du navigateur puis réessayez.');
    setBusy(true);
    try {
      const result = await createDonorAccount({ name, email, password });
      if (!result.ok) { clearDonationDraft(); return setError(result.error ?? 'Création de compte impossible.'); }
      setPassword('');
      setMessage(`${result.message ?? 'Suivez les instructions pour accéder à votre compte.'} Aucun transfert ni justificatif n’a encore été enregistré. Confirmez votre adresse et reconnectez-vous dans cet onglet pour reprendre.`);
      setStep('done');
    } catch { clearDonationDraft(); setError('Inscription non confirmée. Réessayez ou contactez ASM.'); }
    finally { setBusy(false); }
  }
  const selectedCrypto = config?.cryptos.find(item => item.id === optionId && item.enabled);
  const selectedTransfer = config?.transfers.find(item => item.id === optionId && item.enabled);
  const methodReady = method === 'bank' ? !!config?.bank.enabled : method === 'crypto' ? !!selectedCrypto : method === 'transfer' ? !!selectedTransfer : false;
  const paymentDetails = method === 'bank' ? `Virement bancaire — ${config?.bank.bankName ?? ''} — IBAN fin ${config?.bank.iban.replace(/\s/g,'').slice(-4) ?? ''}` : method === 'crypto' && selectedCrypto ? `${selectedCrypto.name} (${selectedCrypto.symbol}) — réseau ${selectedCrypto.network} — adresse fin ${selectedCrypto.address.slice(-8)}` : method === 'transfer' && selectedTransfer ? `${selectedTransfer.provider} — ${selectedTransfer.recipient}` : '';
  const displayConfig = config && method ? { ...config, cryptos: config.cryptos.filter(x => x.id === optionId), transfers: config.transfers.filter(x => x.id === optionId) } : null;
  async function sendProof() {
    if (!selectedCampaign || !user || !method || !methodReady || CONTENT_MODE !== 'supabase') return;
    if (!['donateur','participant','commercial'].includes(user.space)) return setError('Utilisez un compte donateur, participant ou commercial.');
    if (!file && !payload.current) return setError('Choisissez une preuve PDF, JPG ou PNG de 2 Mo maximum.');
    setError(''); setBusy(true);
    try {
      if (!payload.current && file) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (validateSupportFile(file, bytes)) { setError('Fichier invalide. Utilisez un PDF, JPG ou PNG valide de 2 Mo maximum.'); return; }
        let binary = '';
        for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
        payload.current = { p_id: crypto.randomUUID(), p_campaign_id: selectedCampaign.id, p_amount: Number(amount.replace(',','.')), p_method: method === 'bank' ? 'virement' : method === 'crypto' ? 'crypto' : 'fast_transfer', p_payment_details: paymentDetails, p_filename: safeSupportFilename(file.name), p_media_type: file.type, p_content: btoa(binary) };
      }
      setLocked(true);
      const { error: failure } = await getBackendClient().rpc('submit_transfer_proof', payload.current!);
      if (failure) throw failure;
      setFile(null); payload.current = null; clearDonationDraft();
      setMessage('Votre justificatif a été envoyé à l’administration et votre déclaration est en attente. Après vérification de l’encaissement, l’administration vous contactera par e-mail. Aucun e-mail automatique n’est envoyé.');
      setStep('done');
    } catch { setError('Envoi non confirmé. Réessayez sans modifier le formulaire ; vérifiez votre historique avant une nouvelle déclaration.'); }
    finally { setBusy(false); }
  }
  const kinds = [
    { id: 'bank' as const, label: 'Virement bancaire', available: !!config?.bank.enabled },
    { id: 'crypto' as const, label: 'Cryptomonnaies', available: !!config?.cryptos.some(x => x.enabled) },
    { id: 'transfer' as const, label: 'Transfert d’argent rapide', available: !!config?.transfers.some(x => x.enabled) },
  ];
  const stepIndex = step === 'don' ? 0 : step === 'account' ? 1 : step === 'done' ? 3 : step === 'proof' ? 3 : 2;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3" onMouseDown={e => { if (e.target === e.currentTarget) closeSafely(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="donation-modal-title" className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 p-5"><h2 id="donation-modal-title" className="text-xl font-bold">Faites un don</h2><button type="button" onClick={closeSafely} disabled={busy} aria-label="Fermer" className="rounded-full p-2 hover:bg-slate-100"><X size={20}/></button></div>
      <div className="px-5 pt-4 text-sm font-medium text-slate-600">{['Don','Compte','Paiement','Justificatif'].map((label,index)=><span key={label} className={index===stepIndex?'font-bold text-orange-700':''}>{index>0&&' · '}{index+1}. {label}</span>)}</div>
      <div className="overflow-y-auto p-5 space-y-4">
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Ce site ne réalise ni ne vérifie de paiement automatiquement. Le transfert se fait hors du site. Le justificatif et la déclaration restent en attente jusqu’à vérification par ASM. Chaque justificatif correspond à un transfert ponctuel ; aucun prélèvement mensuel n’est mis en place.</p>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {step === 'don' && <div className="space-y-4"><label className="block text-sm font-semibold">{t('support.chooseCampaign')}<select className={field} value={campaignId ?? ''} onChange={e => setCampaignId(e.target.value ? Number(e.target.value) : null)} disabled={locked}><option value="">{loading ? 'Chargement…' : 'Choisir une campagne'}</option>{campaigns.map(({item}) => <option key={item.id} value={item.id}>{campaignField(item.name,lang)}</option>)}</select></label>{campaignsError && <p role="alert" className="text-sm text-red-700">Impossible de charger les campagnes.</p>}
          <label className="block text-sm font-semibold">Montant souhaité en euros<input className={field} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={locked}/></label>
          <label className="block text-sm font-semibold">Fréquence souhaitée<select className={field} value={frequency} onChange={e => setFrequency(e.target.value as typeof frequency)} disabled={locked}><option value="oneTime">Ponctuel</option><option value="monthly">Mensuel souhaité — sans prélèvement automatique</option></select></label>
        </div>}
        {step === 'account' && !user && <div className="space-y-4"><h3 className="font-bold">Compte et suivi</h3><p className="text-sm">Connectez-vous ou créez votre compte avant de poursuivre. Après confirmation de votre e-mail, revenez dans cet onglet pour reprendre. Sur un autre appareil, rouvrez le formulaire de don.</p><button type="button" onClick={() => { if (!saveDonationDraft(draft())) { setError('Impossible de conserver le parcours dans cet onglet.'); return; } onClose(); navigate('/connexion'); }} className="text-sm font-semibold text-violet-700 underline">Se connecter à un compte existant</button><label className="block text-sm font-semibold">Nom<input className={field} autoComplete="name" value={name} onChange={e => setName(e.target.value)}/></label><label className="block text-sm font-semibold">E-mail<input className={field} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label><label className="block text-sm font-semibold">Mot de passe<input className={field} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}/></label></div>}
        {step === 'payment' && <div className="space-y-4"><h3 className="font-bold">Choisissez un moyen disponible</h3><p className="text-sm">Compte : {user?.name} ({user?.email}). Votre type de compte reste inchangé.</p><p className="text-xs text-slate-600">Avant tout transfert, actualisez et vérifiez les coordonnées publiées. Pour une crypto, le montant saisi est une indication en euros et non une conversion garantie.</p><button type="button" disabled={configLoading} onClick={() => void refreshMethods()} className="text-sm text-violet-700 underline disabled:opacity-50">Actualiser les moyens</button>{configError ? <p role="alert" className="text-sm text-red-700">{configError}</p> : !config ? <p role="status" className="text-sm">Chargement des moyens de paiement…</p> : <>{kinds.filter(x=>x.available).length===0&&<p className="text-sm">Aucun moyen n’est publié pour le moment. Contactez ASM.</p>}<div className="flex flex-wrap gap-2">{kinds.filter(x=>x.available).map(x=><button key={x.id} type="button" aria-pressed={method===x.id} onClick={()=>{setMethod(x.id);setOptionId('');}} className={`rounded-xl border px-4 py-2 text-sm ${method===x.id?'border-orange-600 bg-orange-50 font-bold':'border-slate-300'}`}>{x.label}</button>)}</div>{method==='crypto'&&<label className="block text-sm font-semibold">Devise et réseau<select className={field} value={optionId} onChange={e=>setOptionId(e.target.value)}><option value="">Choisir</option>{config.cryptos.filter(x=>x.enabled).map(x=><option key={x.id} value={x.id}>{x.name} ({x.symbol}) — {x.network}</option>)}</select></label>}{method==='transfer'&&<label className="block text-sm font-semibold">Service<select className={field} value={optionId} onChange={e=>setOptionId(e.target.value)}><option value="">Choisir</option>{config.transfers.filter(x=>x.enabled).map(x=><option key={x.id} value={x.id}>{x.provider}</option>)}</select></label>}{method && displayConfig && methodReady && <PaymentMethodsDisplay config={displayConfig} kind={method}/>}</>}</div>}
        {step === 'proof' && <div className="space-y-4"><h3 className="font-bold">Envoyer votre justificatif</h3><p className="text-sm">Vous déclarez avoir effectué le transfert. Joignez une preuve pour permettre à l’administration de vérifier la réception ; le fichier seul ne confirme pas l’encaissement.</p><p className="text-sm break-words">Moyen déclaré : {paymentDetails}</p><label className="block text-sm font-semibold">Justificatif PDF, JPG ou PNG (2 Mo maximum)<input className={field} type="file" accept={SUPPORT_ACCEPT} disabled={locked||busy} onChange={e=>{setFile(e.target.files?.[0]??null);setError('');}} /></label>{file&&<p className="text-xs break-all text-slate-600">{file.name}</p>}</div>}
        {step === 'done' && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-900">{message}</p>}
      </div>
      <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 p-5">{step !== 'don' && step !== 'done' && <button type="button" disabled={busy || locked} onClick={() => { setError(''); setStep(step === 'proof' ? 'payment' : 'don'); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50">Retour</button>}
        {step === 'don' && <button type="button" onClick={advance} className="ml-auto rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Continuer</button>}
        {step === 'account' && !user && <button type="button" disabled={busy} onClick={() => void createAccount()} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Envoi…' : 'Créer mon compte'}</button>}
        {step === 'payment' && <button type="button" disabled={configLoading || !methodReady || !selectedCampaign} onClick={() => { setError(''); setStep('proof'); }} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">Transfert effectué</button>}
        {step === 'proof' && <button type="button" disabled={busy || (!file && !payload.current)} onClick={() => void sendProof()} className="ml-auto rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?'Envoi…':locked?'Réessayer l’envoi':'Envoyer le justificatif'}</button>}
        {step === 'done' && <button type="button" onClick={onClose} className="ml-auto rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Fermer</button>}
      </div>
    </div>
  </div>;
}
