import { createContext, useContext } from 'react';
import type { MemberSnapshot } from '@/lib/memberWorkspace';
export interface MemberContextValue extends MemberSnapshot {
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}
export const MemberContext = createContext<MemberContextValue | null>(null);
export function useMemberWorkspace() {
  const context = useContext(MemberContext);
  if (!context) throw new Error('MemberProvider manquant.');
  return context;
}
