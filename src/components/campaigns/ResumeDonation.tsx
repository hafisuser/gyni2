import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { takeDonationDraft, type DonationDraft } from '@/lib/donationResume';
import SupportModal from './SupportModal';

/** Reprise dans le même onglet après connexion ou confirmation du compte. */
export default function ResumeDonation() {
  const { user, authLoading } = useAuth();
  const [draft,setDraft]=useState<DonationDraft | null>(null);
  useEffect(()=>{
    if (authLoading || !user || !['donateur','participant','commercial'].includes(user.space)) return;
    const saved=takeDonationDraft();
    if(saved) setDraft(saved);
  },[authLoading,user]);
  const close=useCallback(()=>setDraft(null),[]);
  return draft ? <SupportModal resumeDraft={draft} onClose={close}/> : null;
}
