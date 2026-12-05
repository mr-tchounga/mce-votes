'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import en from '@/lib/lang/en.json';
import fr from '@/lib/lang/fr.json';

const dictionaries = { en, fr };
const Context = createContext(null);
export const useI18n = () => useContext(Context);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState('fr');
  useEffect(() => { try { if (localStorage.getItem('lang') === 'en') setLang('en'); } catch {} }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  /** t('totals', { a: 1, b: 2 }) fills the :a and :b placeholders. */
  const t = useCallback((key, params = {}) =>
    (dictionaries[lang][key] ?? key).replace(/:([a-z]+)/g, (m, k) => (k in params ? params[k] : m)), [lang]);
  const toggle = () => {
    const next = lang === 'fr' ? 'en' : 'fr';
    setLang(next);
    try { localStorage.setItem('lang', next); } catch {}
  };
  return <Context.Provider value={{ lang, t, toggle }}>{children}</Context.Provider>;
}
