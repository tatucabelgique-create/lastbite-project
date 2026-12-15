import { createContext, useContext, useState } from "react";

// Dictionnaire minimal fr/de — même pattern que relief.lu (src/lib/i18n.jsx),
// juste beaucoup plus petit pour l'instant (Phase 4). S'étoffera au fil des
// phases suivantes (inscription, réservation, etc.).
const DICT = {
  fr: {
    "app.loading": "Chargement…",
    "app.empty": "Aucun sachet disponible pour l'instant.",
    "bag.pickup": "Retrait",
  },
  de: {
    "app.loading": "Wird geladen…",
    "app.empty": "Momentan keine verfügbaren Tüten.",
    "bag.pickup": "Abholung",
  },
};

const LangContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState("fr");
  function t(key) {
    return (DICT[lang] && DICT[lang][key]) || key;
  }
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useI18n() {
  return useContext(LangContext);
}
