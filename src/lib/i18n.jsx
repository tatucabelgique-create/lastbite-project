import { createContext, useContext, useState } from "react";

// Dictionnaire minimal fr/de — même pattern que relief.lu (src/lib/i18n.jsx),
// juste beaucoup plus petit pour l'instant (Phase 4). S'étoffera au fil des
// phases suivantes (inscription, réservation, etc.).
const DICT = {
  fr: {
    "app.loading": "Chargement…",
    "app.empty": "Aucun sachet disponible pour l'instant.",
    "app.heroTitle": "Le bon repas, au bon prix, avant qu'il ne soit trop tard.",
    "app.heroSub": "Réserve les invendus des commerces près de chez toi.",
    "mission.title": "Pourquoi LastBite ?",
    "mission.text":
      "LastBite réunit les commerces qui ont des invendus et celles et ceux qui veulent bien manger sans gaspiller, en Belgique, en France et en Allemagne.",
    "bag.pickup": "Retrait",
    "cookies.text": "Nous utilisons uniquement des cookies techniques nécessaires au fonctionnement du site pour l'instant.",
    "cookies.decline": "Refuser",
    "cookies.accept": "OK",
  },
  de: {
    "app.loading": "Wird geladen…",
    "app.empty": "Momentan keine verfügbaren Tüten.",
    "app.heroTitle": "Die gute Mahlzeit, zum guten Preis, bevor es zu spät ist.",
    "app.heroSub": "Reserviere unverkaufte Lebensmittel von Geschäften in deiner Nähe.",
    "mission.title": "Warum LastBite?",
    "mission.text":
      "LastBite bringt Geschäfte mit überschüssigen Lebensmitteln und Menschen zusammen, die gut essen wollen, ohne zu verschwenden — in Belgien, Frankreich und Deutschland.",
    "bag.pickup": "Abholung",
    "cookies.text": "Wir verwenden derzeit nur technisch notwendige Cookies für den Betrieb der Website.",
    "cookies.decline": "Ablehnen",
    "cookies.accept": "OK",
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
