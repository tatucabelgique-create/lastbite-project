import { useEffect, useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";

// Port fidèle du bandeau qui vivait dans l'ancien index.html (landing
// statique) — même clé de stockage (cohérence avec relief.lu), même texte,
// même comportement. Nécessaire maintenant que l'app est devenue la page
// racine (plus de landing séparée pour le porter) — voir LASTBITE.md.
const COOKIE_KEY = "lastbite_cookie_consent";

function loadAnalytics() {
  // Volontairement vide pour l'instant — aucun traceur (GA/Clarity/Pixel)
  // configuré pour LastBite, voir RELIEF.md pour le pattern à reprendre une
  // fois ces comptes créés.
}

export default function CookieConsent() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(COOKIE_KEY);
    if (saved === "accepted") loadAnalytics();
    else if (saved !== "declined") setOpen(true);
  }, []);

  function choose(accepted) {
    localStorage.setItem(COOKIE_KEY, accepted ? "accepted" : "declined");
    if (accepted) loadAnalytics();
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div className="cookie-overlay">
      <div className="cookie-modal">
        <p>{t("cookies.text")}</p>
        <div className="cookie-actions">
          <button type="button" className="btn secondary small" onClick={() => choose(false)}>
            {t("cookies.decline")}
          </button>
          <button type="button" className="btn small" onClick={() => choose(true)}>
            {t("cookies.accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
