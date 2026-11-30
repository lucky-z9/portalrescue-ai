import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getScriptFontClass,
  getTranslation,
  isSupportedUiLanguage,
  type TranslationDictionary,
  type UiLanguage,
} from './index';

const STORAGE_KEY = 'portalrescue_ui_language';

interface LanguageContextValue {
  language: UiLanguage;
  setLanguage: (lang: UiLanguage) => void;
  t: TranslationDictionary;
  fontClass: string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(forcedInitial?: UiLanguage): UiLanguage {
  if (forcedInitial && isSupportedUiLanguage(forcedInitial)) {
    return forcedInitial;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isSupportedUiLanguage(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage access failures in restricted environments.
  }
  return 'en';
}

export function LanguageProvider({
  children,
  initialLanguage,
}: {
  children: ReactNode;
  initialLanguage?: UiLanguage;
}) {
  const [language, setLanguageState] = useState<UiLanguage>(() =>
    readInitialLanguage(initialLanguage)
  );

  const setLanguage = useCallback((nextLang: UiLanguage) => {
    setLanguageState(nextLang);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, nextLang);
      }
    } catch {
      // Ignore storage access failures.
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: getTranslation(language),
      fontClass: getScriptFontClass(language),
    }),
    [language, setLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useTranslation(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return ctx;
}
