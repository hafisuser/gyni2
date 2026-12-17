import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import {
  MEMBER_CHANGED,
  MEMBER_STORAGE_KEY,
  loadMemberWorkspace,
  type MemberSnapshot,
} from '@/lib/memberWorkspace';
import { MemberContext } from './memberContext';
const EMPTY: MemberSnapshot = { avatar: null, messages: [], notifications: [] };
export default function MemberProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState({
    key: '',
    data: EMPTY,
    loading: true,
    error: '',
  });
  const request = useRef({ id: 0, active: true });
  const key =
    user &&
    ['participant', 'donateur', 'commercial', 'admin'].includes(user.space)
      ? `${user.space}:${user.id}`
      : '';
  const refresh = useCallback(async () => {
    if (!key || !user) return;
    const id = ++request.current.id;
    try {
      const data = await loadMemberWorkspace(user);
      if (request.current.active && id === request.current.id)
        setState({ key, data, loading: false, error: '' });
    } catch (e) {
      if (request.current.active && id === request.current.id)
        setState((prev) => ({
          key,
          data: prev.key === key ? prev.data : EMPTY,
          loading: false,
          error: e instanceof Error ? e.message : 'Chargement impossible.',
        }));
    }
  }, [key, user]);
  useEffect(() => {
    const controller = request.current;
    controller.active = true;
    controller.id++;
    void refresh();
    const update = () => void refresh();
    const storage = (event: StorageEvent) => {
      if (event.key === MEMBER_STORAGE_KEY || event.key === null) update();
    };
    window.addEventListener(MEMBER_CHANGED, update);
    window.addEventListener('storage', storage);
    window.addEventListener('focus', update);
    const timer =
      CONTENT_MODE === 'supabase' && key
        ? window.setInterval(update, 30000)
        : undefined;
    return () => {
      controller.active = false;
      controller.id++;
      window.removeEventListener(MEMBER_CHANGED, update);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', update);
      window.clearInterval(timer);
    };
  }, [key, refresh]);
  const current =
    key && state.key === key
      ? state
      : { key, data: EMPTY, loading: !!key, error: '' };
  return (
    <MemberContext.Provider
      value={{
        ...current.data,
        loading: current.loading,
        error: current.error,
        refresh,
      }}
    >
      {children}
    </MemberContext.Provider>
  );
}
