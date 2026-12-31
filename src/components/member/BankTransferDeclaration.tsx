import { useEffect, useRef, useState, type FormEvent } from 'react';
import { loadPaymentSettings, type PaymentMethods } from '@/lib/paymentMethods';
import PaymentMethodsDisplay from './PaymentMethodsDisplay';
import { useContent } from '@/components/content/contentContext';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';

export default function BankTransferDeclaration({ onDeclared }: { onDeclared: () => Promise<void> }) {
  const { campaigns } = useContent();
  const [campaignId, setCampaignId] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentMethods | null>(null);
  const [paymentError, setPaymentError] = useState('');
  useEffect(() => {
    let active = true;
    if (CONTENT_MODE === 'supabase') loadPaymentSettings().then(result => { if (active) setPaymentConfig(result.config); }).catch(() => { if (active) setPaymentError('Impossible de charger les coordonnées. Réessayez plus tard.'); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    const parsed = Number(amount.replace(',', '.'));
    if (!campaignId || !Number.isFinite(parsed) || parsed <= 0 || parsed > 1000000000 || !/^\d+(?:[.,]\d{1,2})?$/.test(amount)) {
      setError('Choisissez une campagne et saisissez un montant valide en euros (deux décimales maximum).');
      return;
    }
    if (CONTENT_MODE !== 'supabase' || (!paymentConfig?.bank.enabled && !locked)) {
      setError('La déclaration nécessite la base partagée et un compte membre confirmé.');
      return;
    }
    requestId.current ??= crypto.randomUUID();
    setLocked(true);
    setBusy(true);
    try {
      const { error: failure } = await getBackendClient().rpc('declare_bank_transfer', {
        p_id: requestId.current, p_campaign_id: Number(campaignId), p_amount: parsed,
      });
      if (failure) throw failure;
      setMessage('Déclaration enregistrée en attente. Aucun paiement n’a été reçu ou vérifié par le site.');
      setCampaignId('');
      setAmount('');
      requestId.current = null;
      setLocked(false);
      try { await onDeclared(); } catch { setMessage('Déclaration enregistrée en attente, mais l’historique n’a pas pu être actualisé. Rechargez la page.'); }
    } catch {
      setError('Enregistrement non confirmé. Réessayez sans modifier les données ; vérifiez aussi votre historique avant de créer une nouvelle déclaration.');
    } finally { setBusy(false); }
  }

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="declare-transfer-title">
      <h2 id="declare-transfer-title" className="text-lg font-bold text-slate-900">Déclarer un virement</h2>
      <p className="mt-2 text-sm text-slate-600">Cette déclaration ne réalise pas de paiement. Après réception du virement, l’administration vérifiera et confirmera le don. Consultez les coordonnées publiées par l’association ci-dessous.</p>
      {paymentError && <p role="alert" className="mt-3 text-sm text-red-700">{paymentError}</p>}
      {paymentConfig && <div className="mt-4"><PaymentMethodsDisplay config={paymentConfig} kind="bank" /></div>}
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm font-medium">Campagne
          <select required disabled={busy || locked} value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className="rounded-xl border border-slate-300 bg-white p-3">
            <option value="">Choisir une campagne</option>
            {campaigns.map(({ item }) => <option key={item.id} value={item.id}>{item.name.fr}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">Montant en euros
          <input required disabled={busy || locked} type="number" min="0.01" max="1000000000" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-40 rounded-xl border border-slate-300 p-3" />
        </label>
        <button disabled={busy || CONTENT_MODE !== 'supabase' || (!paymentConfig?.bank.enabled && !locked)} className="rounded-xl bg-[var(--space-primary)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Enregistrement…' : locked ? 'Réessayer' : 'Déclarer'}</button>
      </form>
      {CONTENT_MODE !== 'supabase' && <p className="mt-3 text-sm text-slate-600">Déclaration indisponible en mode local.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-green-700">{message}</p>}
    </section>
  );
}
