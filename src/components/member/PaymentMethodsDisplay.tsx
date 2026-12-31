import type { PaymentMethods } from '@/lib/paymentMethods';

export default function PaymentMethodsDisplay({ config, kind = 'all' }: { config: PaymentMethods; kind?: 'all' | 'bank' | 'crypto' | 'transfer' }) {
  const bank = (kind === 'all' || kind === 'bank') && config.bank.enabled;
  const cryptos = kind === 'all' || kind === 'crypto' ? config.cryptos.filter(c => c.enabled) : [];
  const transfers = kind === 'all' || kind === 'transfer' ? config.transfers.filter(c => c.enabled) : [];
  if (!bank && !cryptos.length && !transfers.length) return <p className="text-sm text-slate-600">Aucun moyen de paiement n’est disponible pour le moment. Contactez l’association.</p>;
  return <div className="space-y-3 text-sm">
    {bank && <section className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold">Virement bancaire</h4><dl className="mt-2 space-y-1 break-words"><div><dt className="inline font-medium">Banque : </dt><dd className="inline">{config.bank.bankName}</dd></div><div><dt className="inline font-medium">Titulaire : </dt><dd className="inline">{config.bank.accountHolder}</dd></div><div><dt className="inline font-medium">IBAN : </dt><dd className="inline break-all">{config.bank.iban}</dd></div>{config.bank.bic && <div><dt className="inline font-medium">BIC : </dt><dd className="inline">{config.bank.bic}</dd></div>}</dl>{config.bank.instructions && <p className="mt-2 whitespace-pre-wrap break-words">{config.bank.instructions}</p>}</section>}
    {cryptos.map(c => <section key={c.id} className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold">{c.name} ({c.symbol})</h4><p className="mt-1">Réseau : <strong>{c.network}</strong></p><p className="mt-1 break-all">Adresse publique : {c.address}</p><p className="mt-2 text-xs text-amber-800">Vérifiez la devise, le réseau et l’adresse avant tout transfert : une erreur peut être irréversible.</p></section>)}
    {transfers.map(c => <section key={c.id} className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold">Transfert rapide : {c.provider}</h4><p className="mt-1 break-words">Bénéficiaire : {c.recipient}</p><p className="mt-2 whitespace-pre-wrap break-words">{c.instructions}</p></section>)}
  </div>;
}
