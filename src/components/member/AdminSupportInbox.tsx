import { useCallback, useEffect, useRef, useState } from 'react';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';

type RequestItem = { id: string; name: string; email: string; phone: string; message: string; status: 'pending' | 'in_progress' | 'done'; attachment_name: string | null; created_at: string };
const labels: Record<RequestItem['status'], string> = { pending: 'À traiter', in_progress: 'En cours', done: 'Traitée' };

export default function AdminSupportInbox() {
  const [items, setItems] = useState<RequestItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (CONTENT_MODE !== 'supabase') return;
    const version = ++request.current;
    setError(''); setLoading(true);
    try {
      const all: RequestItem[] = [];
      for (let from = 0; ; from += 500) {
        const { data, error: failure } = await getBackendClient().from('support_requests')
          .select('id,name,email,phone,message,status,attachment_name,created_at')
          .order('created_at', { ascending: false }).order('id').range(from, from + 499);
        if (failure) throw failure;
        all.push(...(data ?? []));
        if ((data?.length ?? 0) < 500) break;
      }
      if (version === request.current) setItems(all);
    } catch { if (version === request.current) setError('Impossible de charger les demandes. Vérifiez la connexion et la migration de la base.'); }
    finally { if (version === request.current) setLoading(false); }
  }, []);
  useEffect(() => {
    const tracker = request;
    void refresh();
    return () => { tracker.current++; };
  }, [refresh]);

  async function setStatus(item: RequestItem, status: RequestItem['status']) {
    setBusy(item.id); setError('');
    try {
      const { error: failure } = await getBackendClient().rpc('set_support_request_status', { p_id: item.id, p_status: status });
      if (failure) throw failure;
      await refresh();
    } catch { setError('Modification non confirmée. Actualisez la liste et réessayez.'); }
    finally { setBusy(''); }
  }
  async function download(item: RequestItem) {
    setBusy(item.id); setError('');
    try {
      const { data, error: failure } = await getBackendClient().rpc('get_support_request_file', { p_id: item.id });
      if (failure || !data || typeof data.content !== 'string' || typeof data.name !== 'string') throw new Error('invalid');
      const binary = atob(data.content.replace(/\s/g, ''));
      const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      const link = document.createElement('a'); link.href = url; link.download = data.name; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError('Téléchargement impossible. Réessayez après actualisation.'); }
    finally { setBusy(''); }
  }
  return <section id="admin-support-inbox" className="scroll-mt-28 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-lg font-bold text-slate-900">Demandes d’aide et d’accompagnement</h2>
    <p className="mt-2 text-sm text-slate-600">Les demandes sont privées. Répondez directement au demandeur ; aucun e-mail automatique n’est envoyé. Analysez les pièces jointes avant ouverture.</p>
    {CONTENT_MODE === 'local' ? <p className="mt-3 text-sm">La boîte de demandes nécessite la base partagée.</p> : <>
      <button type="button" disabled={loading || !!busy} onClick={() => void refresh()} className="mt-3 text-sm font-semibold text-violet-700 underline">Actualiser</button>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {loading && <p role="status" className="mt-3 text-sm">Chargement…</p>}
      {!loading && !error && items.length === 0 && <p className="mt-3 text-sm text-slate-500">Aucune demande pour le moment.</p>}
      <ul className="mt-4 space-y-4">{items.map(item => <li key={item.id} className="rounded-xl border border-slate-200 p-4 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><strong className="break-words">{item.name}</strong><span>{labels[item.status] ?? 'État inconnu'}</span></div>
        <p className="mt-1 break-all text-slate-600">{item.email} · {item.phone}</p>
        <p className="mt-2 whitespace-pre-wrap break-words">{item.message}</p>
        <p className="mt-2 break-all text-xs text-slate-500">Réf. {item.id} · {new Date(item.created_at).toLocaleString('fr-FR')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a className="font-semibold text-violet-700 underline" href={`mailto:${encodeURIComponent(item.email)}`}>Répondre par e-mail</a>
          {item.attachment_name && <button type="button" disabled={!!busy} onClick={() => void download(item)} className="font-semibold text-violet-700 underline">Télécharger la pièce jointe</button>}
          <label className="flex items-center gap-2">État <select value={item.status} disabled={!!busy || loading} onChange={e => void setStatus(item, e.target.value as RequestItem['status'])} className="rounded-lg border border-slate-300 bg-white p-2">{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
      </li>)}</ul>
    </>}
  </section>;
}
