import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import en from './en'
import hi from './hi'
import mr from './mr'
import gu from './gu'
import te from './te'
import ml from './ml'
import ta from './ta'

export const LANGUAGES = [
  { code: 'en', label: 'English', dict: en },
  { code: 'hi', label: 'हिन्दी', dict: hi },
  { code: 'mr', label: 'मराठी', dict: mr },
  { code: 'gu', label: 'ગુજરાતી', dict: gu },
  { code: 'te', label: 'తెలుగు', dict: te },
  { code: 'ml', label: 'മലയാളം', dict: ml },
  { code: 'ta', label: 'தமிழ்', dict: ta },
]

const STORAGE_KEY = 'pashupehchan.lang'

function initialLanguage() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (LANGUAGES.some((l) => l.code === saved)) return saved
  } catch {
    // storage unavailable; fall back to English
  }
  return 'en'
}

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage)

  useEffect(() => {
    document.documentElement.lang = language
    try {
      window.localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // ignore
    }
  }, [language])

  const t = useCallback(
    (key, vars) => {
      const dict = LANGUAGES.find((l) => l.code === language)?.dict || en
      const text = dict[key] ?? en[key] ?? key
      return vars ? text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? vars[name] : m)) : text
    },
    [language],
  )

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}
