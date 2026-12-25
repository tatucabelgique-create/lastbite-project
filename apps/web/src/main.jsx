import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "@shared/lib/i18n.jsx";
import WebRoot from "./WebRoot.jsx";
import "@app/styles.css";

// Pas de service worker ni de UpdatePrompt ici : seul /app/ (apps/pwa) en
// enregistre un. Un SW enregistré ici aurait une portée par défaut "/" qui
// engloberait aussi /app/*, entrant en conflit avec le SW propre de l'app
// PWA — et la vitrine n'a de toute façon pas besoin de mode hors-ligne.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <I18nProvider>
      <WebRoot />
    </I18nProvider>
  </StrictMode>
);
