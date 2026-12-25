import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "@shared/lib/i18n.jsx";
import UpdatePrompt from "@shared/components/UpdatePrompt.jsx";
import PwaRoot from "./PwaRoot.jsx";
import "@app/styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <I18nProvider>
      <PwaRoot />
    </I18nProvider>
    <UpdatePrompt />
  </StrictMode>
);
