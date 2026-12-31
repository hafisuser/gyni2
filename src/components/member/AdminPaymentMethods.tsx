import { useEffect, useState } from 'react';
import { CONTENT_MODE } from '@/lib/backend';
import { emptyPaymentMethods, loadPaymentSettings, savePaymentSettings, type BankMethod, type CryptoMethod, type FastTransferMethod, type PaymentMethods } from '@/lib/paymentMethods';

const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  return <label className="block text-sm font-medium text-slate-700">{label}{multiline ? <textarea className={inputClass} rows={3} value={value} onChange={e => onChange(e.target.value)} /> : <input className={inputClass} value={value} onChange={e => onChange(e.target.value)} />}</label>;
}
function Toggle({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} /> Publié</label>;
}
export default function AdminPaymentMethods() {
  const [config, setConfig] = useState<PaymentMethods>(emptyPaymentMethods);
  const [revision, setRevision] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    if (CONTENT_MODE !== 'supabase') return;
    loadPaymentSettings().then(data => { if (active) { setConfig(data.config); setRevision(data.revision); } }).catch(() => { if (active) setError('Impossible de charger les moyens de paiement. Vérifiez la connexion et la migration.'); });
    return () => { active = false; };
  }, []);
  const change = (next: PaymentMethods) => { setConfig(next); setDirty(true); setMessage(''); setError(''); };
  const bank = (patch: Partial<BankMethod>) => change({ ...config, bank: { ...config.bank, ...patch } });
  const crypto = (id: string, patch: Partial<CryptoMethod>) => change({ ...config, cryptos: config.cryptos.map(item => item.id === id ? { ...item, ...patch } : item) });
  const transfer = (id: string, patch: Partial<FastTransferMethod>) => change({ ...config, transfers: config.transfers.map(item => item.id === id ? { ...item, ...patch } : item) });
  async function reload() {
    if (dirty && !window.confirm('Abandonner les modifications non enregistrées ?')) return;
    setBusy(true); setError(''); setMessage('');
    try { const next = await loadPaymentSettings(); setConfig(next.config); setRevision(next.revision); setDirty(false); }
    catch { setError('Chargement impossible. Les modifications non enregistrées sont conservées.'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (revision === null) return;
    setBusy(true); setError(''); setMessage('');
    try { const next = await savePaymentSettings(config, revision); setRevision(next); setDirty(false); setMessage('Configuration enregistrée dans la base. Les moyens publiés sont visibles par tous.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement non confirmé.'); }
    finally { setBusy(false); }
  }
  return <section id="admin-payment" className="scroll-mt-28 rounded-[24px] border border-slate-200 bg-white p-6 sm:p-8">
    <h3 className="text-lg font-bold text-slate-900">Moyens de paiement</h3>
    <p className="mt-2 text-sm text-slate-600">Ces coordonnées sont publiques dès leur publication. Ne saisissez jamais de clé privée, mot de passe ou accès de paiement. Les virements et transferts restent à vérifier manuellement ; aucune carte bancaire n’est encaissée par ce site.</p>
    {CONTENT_MODE !== 'supabase' ? <p className="mt-3 text-sm text-red-700">La configuration partagée nécessite la base de données.</p> : <>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}
      {revision === null && !error && <p className="mt-3 text-sm">Chargement…</p>}
      {revision === null && error && <button type="button" disabled={busy} onClick={() => void reload()} className="mt-3 text-sm text-violet-700 underline">Réessayer</button>}
      {revision !== null && <fieldset disabled={busy} className="mt-5 space-y-5 disabled:opacity-70">
        <div className="rounded-xl border border-slate-200 p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Virement bancaire</h4><Toggle value={config.bank.enabled} onChange={enabled => bank({ enabled })} /></div>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Banque" value={config.bank.bankName} onChange={bankName => bank({bankName})} /><Field label="Titulaire" value={config.bank.accountHolder} onChange={accountHolder => bank({accountHolder})} /><Field label="IBAN" value={config.bank.iban} onChange={iban => bank({iban})} /><Field label="BIC (facultatif)" value={config.bank.bic} onChange={bic => bank({bic})} /></div><Field label="Instructions" value={config.bank.instructions} onChange={instructions => bank({instructions})} multiline />
        </div>
        <div className="rounded-xl border border-slate-200 p-4 space-y-3"><div className="flex items-center justify-between"><h4 className="font-semibold">Cryptomonnaies</h4><button type="button" onClick={() => change({...config,cryptos:[...config.cryptos,{id:cryptoRandom(),enabled:false,name:'',symbol:'',network:'',address:''}]})} className="text-sm font-semibold text-violet-700 underline">Ajouter</button></div>
          <p className="text-xs text-slate-600">Adresse publique uniquement : vérifiez soigneusement la devise et le réseau avant publication. Une erreur peut entraîner une perte irréversible.</p>
          {config.cryptos.map(item => <div key={item.id} className="space-y-3 rounded-lg border border-slate-200 p-3"><div className="flex justify-between"><Toggle value={item.enabled} onChange={enabled => crypto(item.id,{enabled})}/><button type="button" onClick={() => change({...config,cryptos:config.cryptos.filter(c => c.id !== item.id)})} className="text-sm text-red-700 underline">Supprimer</button></div><div className="grid gap-3 sm:grid-cols-3"><Field label="Nom" value={item.name} onChange={name => crypto(item.id,{name})}/><Field label="Symbole" value={item.symbol} onChange={symbol => crypto(item.id,{symbol})}/><Field label="Réseau exact" value={item.network} onChange={network => crypto(item.id,{network})}/></div><Field label="Adresse publique de réception" value={item.address} onChange={address => crypto(item.id,{address})}/></div>)}
        </div>
        <div className="rounded-xl border border-slate-200 p-4 space-y-3"><div className="flex items-center justify-between"><h4 className="font-semibold">Transfert d’argent rapide</h4><button type="button" onClick={() => change({...config,transfers:[...config.transfers,{id:cryptoRandom(),enabled:false,provider:'',recipient:'',instructions:''}]})} className="text-sm font-semibold text-violet-700 underline">Ajouter</button></div>
          {config.transfers.map(item => <div key={item.id} className="space-y-3 rounded-lg border border-slate-200 p-3"><div className="flex justify-between"><Toggle value={item.enabled} onChange={enabled => transfer(item.id,{enabled})}/><button type="button" onClick={() => change({...config,transfers:config.transfers.filter(c => c.id !== item.id)})} className="text-sm text-red-700 underline">Supprimer</button></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Prestataire" value={item.provider} onChange={provider => transfer(item.id,{provider})}/><Field label="Bénéficiaire / coordonnées publiques" value={item.recipient} onChange={recipient => transfer(item.id,{recipient})}/></div><Field label="Instructions pour le transfert" value={item.instructions} onChange={instructions => transfer(item.id,{instructions})} multiline /></div>)}
        </div>
        <div className="flex flex-wrap gap-3"><button type="button" onClick={() => void save()} disabled={!dirty} className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Enregistrer et publier les moyens cochés</button><button type="button" onClick={() => void reload()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Recharger</button></div>
      </fieldset>}
    </>}
  </section>;
}
function cryptoRandom() { return globalThis.crypto.randomUUID(); }
