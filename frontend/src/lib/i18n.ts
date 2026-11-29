import React, { createContext, useContext, useState } from 'react'

export type AppLanguage = 'en' | 'hi'

const STORAGE_KEY = 'responda_lang'

interface LanguageContextValue {
  lang: AppLanguage
  setLang: (lang: AppLanguage) => void
  toggleLang: () => void
  t: (en: string, hi: string) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved === 'hi' ? 'hi' : 'en'
    } catch {
      return 'en'
    }
  })

  const setLang = (next: AppLanguage) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage failures
    }
  }

  const toggleLang = () => setLang(lang === 'en' ? 'hi' : 'en')

  const t = (en: string, hi: string) => (lang === 'hi' ? hi : en)

  return React.createElement(
    LanguageContext.Provider,
    { value: { lang, setLang, toggleLang, t } },
    children,
  )
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      toggleLang: () => {},
      t: (en: string) => en,
    }
  }
  return ctx
}

export function speakText(text: string, lang: AppLanguage): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
    utter.rate = 0.95
    window.speechSynthesis.speak(utter)
    return true
  } catch {
    return false
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}
