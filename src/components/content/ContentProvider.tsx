import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CONTENT_CHANGED,
  initialCatalogue,
  loadCatalogue,
  type Catalogue,
} from '@/lib/contentRepository';
import { CONTENT_MODE } from '@/lib/backend';

import { ContentContext, useContent } from './contentContext';

export function ContentProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Catalogue>(() =>
    CONTENT_MODE === 'local'
      ? initialCatalogue()
      : { campaigns: [], project_calls: [] },
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef({ id: 0, active: true });
  const refresh = useCallback(async () => {
    const current = ++request.current.id;
    try {
      const catalogue = await loadCatalogue();
      if (request.current.active && current === request.current.id) {
        setData(catalogue);
        setError('');
      }
    } catch (e) {
      if (request.current.active && current === request.current.id)
        setError(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (request.current.active && current === request.current.id)
        setLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = request.current;
    controller.active = true;
    void refresh();
    const update = () => {
      void refresh();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === 'asm-content-v1' || event.key === null) update();
    };
    window.addEventListener(CONTENT_CHANGED, update);
    window.addEventListener('storage', storage);
    window.addEventListener('focus', update);
    const interval =
      CONTENT_MODE === 'supabase'
        ? window.setInterval(update, 60000)
        : undefined;
    return () => {
      controller.active = false;
      window.removeEventListener(CONTENT_CHANGED, update);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', update);
      window.clearInterval(interval);
    };
  }, [refresh]);
  return (
    <ContentContext.Provider value={{ ...data, loading, error, refresh }}>
      {children}
    </ContentContext.Provider>
  );
}
export function ContentStatus() {
  const { loading, error, refresh } = useContent();
  if (!loading && !error) return null;
  return (
    <div
      role={error ? 'alert' : 'status'}
      className="m-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
    >
      {loading ? 'Chargement du catalogue…' : error}
      {error && (
        <button
          type="button"
          onClick={() => void refresh()}
          className="ml-4 font-semibold underline"
        >
          Réessayer
        </button>
      )}
    </div>
  );
}
