import { useCallback, useEffect, useState } from 'react';
import { CONTENT_MODE, getBackendClient } from '@/lib/backend';

type Row = { id: string; email: string; campaign_name: string; amount: number | string; method: string; created_at: string };
const methodLabel: Record<string, string> = { virement: 'Virement bancaire', crypto: 'Cryptomonnaie', fast_transfer: 'Transfert rapide' };
export default function AdminTransferProofs() {
  const [rows,setRows]=useState<Row[]>([]);
  const [loading,setLoading]=useState(false);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [details,setDetails]=useState<Record<string,string>>({});
  const refresh=useCallback(async()=>{
    if (CONTENT_MODE !== 'supabase') return;
    setLoading(true); setError('');
    try {
      const all: Row[]=[];
      for(let from=0;;from+=500){
        const {data,error:failure}=await getBackendClient().from('donor_donations').select('id,email,campaign_name,amount,method,created_at').eq('status','pending').like('provider_reference','proof:%').order('created_at',{ascending:true}).order('id').range(from,from+499);
        if(failure) throw failure;
        all.push(...(data??[])); if((data?.length??0)<500) break;
      }
      setRows(all);
    } catch { setError('Impossible de charger les preuves. Vérifiez la connexion et les migrations.'); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{void refresh();},[refresh]);
  async function download(row:Row){
    setBusy(row.id);setError('');
    try {
      const {data,error:failure}=await getBackendClient().rpc('get_transfer_proof',{p_id:row.id});
      if(failure || !data || typeof data.content!=='string' || typeof data.name!=='string' || typeof data.details!=='string') throw new Error('invalid');
      const binary=atob(data.content.replace(/\s/g,''));
      const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      const link=document.createElement('a');link.href=url;link.download=data.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setDetails(previous=>({...previous,[row.id]:data.details}));
    } catch {setError('Téléchargement impossible. Actualisez et réessayez.');}
    finally {setBusy('');}
  }
  async function confirm(row:Row){
    if(!window.confirm(`Avez-vous vérifié la réception effective de ${Number(row.amount).toFixed(2)} € pour ${row.email} ? La pièce seule ne prouve pas l’encaissement.`)) return;
    setBusy(row.id);setError('');setMessage('');
    try {
      const {error:failure}=await getBackendClient().rpc('confirm_transfer_proof',{p_id:row.id});
      if(failure) throw failure;
      setMessage(`Réception confirmée. Aucun e-mail automatique n’a été envoyé : contactez ${row.email} vous-même.`);
      await refresh();
    } catch {setError('Confirmation non enregistrée ou déjà traitée. Actualisez et vérifiez.');}
    finally {setBusy('');}
  }
  return <section id="admin-transfer-proofs" className="scroll-mt-28 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-lg font-bold text-slate-900">Transferts avec justificatif</h2>
    <p className="mt-2 text-sm text-slate-600">Le justificatif ne prouve pas l’encaissement. Vérifiez la réception effective auprès de la banque ou du prestataire avant confirmation. Analysez les fichiers avant ouverture. Après confirmation, envoyez vous-même un e-mail au donateur.</p>
    {CONTENT_MODE !== 'supabase' ? <p className="mt-3 text-sm">La boîte des justificatifs nécessite la base partagée.</p> : <>
      <button type="button" onClick={()=>void refresh()} disabled={loading||!!busy} className="mt-3 text-sm font-semibold text-violet-700 underline">Actualiser</button>
      {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-3 text-sm text-green-700">{message}</p>}
      {loading&&<p role="status" className="mt-3 text-sm">Chargement…</p>}{!loading&&!error&&rows.length===0&&<p className="mt-3 text-sm text-slate-500">Aucun justificatif en attente.</p>}
      <ul className="mt-4 space-y-3">{rows.map(row=><li key={row.id} className="rounded-xl border border-slate-200 p-4 text-sm"><p className="font-semibold break-words">{row.campaign_name} · {Number(row.amount).toFixed(2)} €</p><p>{methodLabel[row.method]??'Transfert'}</p><p className="break-all text-slate-600">{row.email}</p><p className="break-all text-xs text-slate-500">Réf. {row.id} · {new Date(row.created_at).toLocaleString('fr-FR')}</p>{details[row.id]&&<p className="mt-2 break-words">Moyen déclaré : {details[row.id]}</p>}<div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={!!busy||loading} onClick={()=>void download(row)} className="font-semibold text-violet-700 underline">Télécharger la preuve</button><a href={`mailto:${encodeURIComponent(row.email)}`} className="font-semibold text-violet-700 underline">Contacter par e-mail</a><button type="button" disabled={!!busy||loading} onClick={()=>void confirm(row)} className="rounded-xl bg-violet-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy===row.id?'Traitement…':'Confirmer la réception'}</button></div></li>)}</ul>
    </>}
  </section>;
}
