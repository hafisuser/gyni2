import { useCallback, useEffect, useState } from 'react';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';

type Transfer = { id: string; email: string; campaign_name: string; amount: number | string; created_at: string };

export default function AdminBankTransfers() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    if (CONTENT_MODE !== 'supabase') return;
    setLoading(true);
    setError('');
    try {
      const all: Transfer[] = [];
      for (let from = 0; ; from += 500) {
        const { data, error: failure } = await getBackendClient().from('donor_donations')
          .select('id,email,campaign_name,amount,created_at').eq('status', 'pending')
          .eq('method', 'virement').like('provider_reference', 'declaration:%')
          .order('created_at', { ascending: true }).order('id').range(from, from + 499);
        if (failure) throw failure;
        all.push(...(data ?? []));
        if ((data?.length ?? 0) < 500) break;
      }
      setTransfers(all);
    } catch { setError('Impossible de charger les déclarations. Vérifiez la connexion et les migrations.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function confirmTransfer(row: Transfer) {
    if (!window.confirm(`Confirmer avoir vérifié la réception bancaire de ${Number(row.amount).toFixed(2)} € pour ${row.email} ?`)) return;
    setBusy(row.id);
    setError('');
    try {
      const { error: failure } = await getBackendClient().rpc('confirm_bank_transfer', { p_id: row.id });
      if (failure) throw failure;
      await refresh();
    } catch { setError('Confirmation impossible ou déjà traitée. Actualisez la liste et vérifiez le relevé bancaire.'); }
    finally { setBusy(''); }
  }

  return (
    <section id="admin-bank-transfers" className="scroll-mt-28 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-slate-900">Virements à confirmer</h2>
      <p className="mt-2 text-sm text-slate-600">Une déclaration n’est pas une preuve de paiement. Confirmez seulement après avoir vérifié le relevé bancaire et rapproché le montant et le donateur.</p>
      {CONTENT_MODE === 'local' ? <p className="mt-3 text-sm">La confirmation nécessite la base partagée ; aucun don local ne peut être confirmé ici.</p> : <>
        <button type="button" onClick={() => void refresh()} disabled={loading || !!busy} className="mt-3 text-sm font-semibold text-violet-700 underline">Actualiser</button>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        {!loading && !error && transfers.length === 0 && <p className="mt-3 text-sm text-slate-500">Aucune déclaration en attente.</p>}
        {loading && <p role="status" className="mt-3 text-sm">Chargement…</p>}
        <ul className="mt-4 space-y-3">{transfers.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <div className="min-w-0 text-sm"><p className="break-words font-semibold">{row.campaign_name} · {Number(row.amount).toFixed(2)} €</p><p className="break-all text-slate-600">{row.email}</p><p className="break-all text-xs text-slate-500">Réf. {row.id} · {new Date(row.created_at).toLocaleDateString('fr-FR')}</p></div>
          <button type="button" disabled={!!busy || loading} onClick={() => void confirmTransfer(row)} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy === row.id ? 'Confirmation…' : 'Confirmer la réception'}</button>
        </li>)}</ul>
      </>}
    </section>
  );
}
