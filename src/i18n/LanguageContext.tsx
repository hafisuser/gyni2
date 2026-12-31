import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { detectLang, translations, type Lang } from './translations';

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
  { code: 'es', label: 'ES' },
];

type LanguageValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: <T = string>(key: string, params?: Record<string, string | number>) => T;
};

const STORAGE_KEY = 'asm-lang';

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const stored =
        typeof localStorage !== 'undefined'
          ? (localStorage.getItem(STORAGE_KEY) as Lang | null)
          : null;
      if (stored === 'fr' || stored === 'en' || stored === 'de' || stored === 'es') {
        return stored;
      }
    } catch {
      // localStorage inaccessible — fall through to detection
    }
    return detectLang();
  });

  // Persist the choice. Seo owns <html lang> and route-specific metadata.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage failures
    }
  }, [lang]);

  const t = useCallback(
    <T = string>(
      key: string,
      params?: Record<string, string | number>
    ) => {
      const raw =
        (translations[lang]?.[key] ?? translations.fr[key] ?? key) as T;
      if (params && typeof raw === 'string') {
        return raw.replace(/\{(\w+)\}/g, (_, k: string) =>
          String(params[k] ?? `{${k}}`)
        ) as T;
      }
      return raw;
    },
    [lang],
  );

  const setLang = useCallback((next: Lang) => setLangState(next), []);

  const value = useMemo(
    () => ({ lang, setLang, t }),
    [lang, setLang, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
