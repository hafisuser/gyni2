import { createContext, useContext } from 'react';
import type { Catalogue } from '@/lib/contentRepository';
export type ContentContextValue = Catalogue & {
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
};
export const ContentContext = createContext<ContentContextValue | null>(null);
export function useContent() {
  const value = useContext(ContentContext);
  if (!value) throw new Error('ContentProvider manquant.');
  return value;
}
