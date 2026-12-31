import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';
import BankTransferDeclaration from './BankTransferDeclaration';

type Entry = { id: string; campaign_name: string; amount: number; status: string; created_at: string };

/** Le registre appartient à l'utilisateur, quel que soit son espace principal. */
export default function MemberDonations() {
  const { user } = useAuth();
  const [data, setData] = useState<{ owner: string; entries: Entry[] }>({ owner: '', entries: [] });
  const entries = data.owner === user?.id ? data.entries : [];
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    if (!user || CONTENT_MODE !== 'supabase') return;
    setError('');
    setLoading(true);
    try {
      const rows: Entry[] = [];
      for (let from = 0; ; from += 500) {
        const { data, error: failure } = await getBackendClient().from('donor_donations')
          .select('id,campaign_name,amount,status,created_at').eq('user_id', user.id)
          .order('created_at', { ascending: false }).order('id').range(from, from + 499);
        if (failure) throw failure;
        rows.push(...(data ?? []));
        if ((data?.length ?? 0) < 500) break;
      }
      setData({ owner: user.id, entries: rows });
    } catch { setError('Impossible de charger vos déclarations. Réessayez.'); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => {
    void refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);
  return <div className="space-y-4">
    <BankTransferDeclaration onDeclared={refresh} />
    {CONTENT_MODE === 'supabase' && <section className="rounded-[20px] border border-slate-200 bg-white p-5" aria-labelledby="member-donation-history">
      <h2 id="member-donation-history" className="text-lg font-bold">Mes déclarations de don</h2>
      <p className="mt-2 text-sm text-slate-600">Votre compte conserve son espace actuel. Un don en attente n’est pas un paiement confirmé.</p>
      <button type="button" onClick={() => void refresh()} disabled={loading} className="mt-2 text-sm font-semibold underline">Actualiser</button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {loading && <p role="status" className="mt-2 text-sm">Chargement…</p>}
      {!loading && !error && entries.length === 0 && <p className="mt-2 text-sm text-slate-600">Aucune déclaration enregistrée.</p>}
      <ul className="mt-3 space-y-2">{entries.map((entry) => <li key={entry.id} className="rounded-xl border border-slate-200 p-3 text-sm">
        <p className="font-semibold">{entry.campaign_name} · {Number(entry.amount).toFixed(2)} €</p>
        <p>{entry.status === 'pending' ? 'En attente de confirmation' : entry.status === 'confirmed' ? 'Confirmé' : entry.status === 'refunded' ? 'Remboursé' : 'État inconnu'}</p>
        <p className="break-all text-xs text-slate-500">Réf. {entry.id} · {new Date(entry.created_at).toLocaleDateString('fr-FR')}</p>
      </li>)}</ul>
    </section>}
  </div>;
}
