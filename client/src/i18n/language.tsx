import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { business } from '../../../shared/business.ts';
import { LANGUAGES, LOCALES, type Language } from '../../../shared/language.ts';
import { en, type Text } from './en.ts';
import { fr } from './fr.ts';

const TEXTS: Record<Language, Text> = { en, fr };
const STORAGE_KEY = 'language';
const URL_PARAM = 'lang'; // links in French emails use it

const known = (value: string | null) => LANGUAGES.find((language) => language === value);

// Browsers can block storage. The choice then lasts until the page is closed.
function savedLanguage() {
  try {
    return known(localStorage.getItem(STORAGE_KEY));
  } catch {
    return undefined;
  }
}

function saveLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Nothing to do.
  }
}

const firstLanguage = (): Language =>
  known(new URLSearchParams(location.search).get(URL_PARAM)) ??
  savedLanguage() ??
  (navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en');

type Value = { language: Language; text: Text; setLanguage: (language: Language) => void };

// Without a provider, as on the admin page, everything is in English.
const LanguageContext = createContext<Value>({ language: 'en', text: en, setLanguage: () => {} });

export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrent] = useState(firstLanguage);
  const text = TEXTS[language];

  useEffect(() => {
    document.documentElement.lang = LOCALES[language];
    document.title = business[language].name;
    document.querySelector('meta[name="description"]')?.setAttribute('content', text.description);
  }, [language, text]);

  function setLanguage(next: Language) {
    saveLanguage(next);
    // Otherwise the address would undo this choice on the next visit.
    const url = new URL(location.href);
    if (url.searchParams.has(URL_PARAM)) {
      url.searchParams.delete(URL_PARAM);
      history.replaceState(history.state, '', url);
    }
    setCurrent(next);
  }

  return <LanguageContext value={{ language, text, setLanguage }}>{children}</LanguageContext>;
}
