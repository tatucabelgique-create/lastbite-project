import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { I18nProvider } from "@shared/lib/i18n.jsx";
import WebRoot from "./WebRoot.jsx";
import "@app/styles.css";

// Pas de service worker ni de UpdatePrompt ici : seul /app/ (apps/pwa) en
// enregistre un. Un SW enregistré ici aurait une portée par défaut "/" qui
// engloberait aussi /app/*, entrant en conflit avec le SW propre de l'app
// PWA — et la vitrine n'a de toute façon pas besoin de mode hors-ligne.
// BrowserRouter (pas HashRouter) pour des URLs propres (/panier/:bagId) —
// voir public/404.html pour le filet de secours GitHub Pages sur un lien
// direct/partagé.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <WebRoot />
      </BrowserRouter>
    </I18nProvider>
  </StrictMode>
);
