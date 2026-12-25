import { useI18n } from "@shared/lib/i18n.jsx";

// Filtre "Régime" (Parcourir) — même sheet que les modales Catégorie/Heure
// de collecte. Multi-sélection (pas un choix exclusif) : un sachet peut être
// végétarien ET vegan, et cocher les deux élargit les résultats plutôt que
// de les restreindre (voir browseBags, App.jsx).
export default function DietModal({ selected, onToggle, onClear, onClose }) {
  const { t } = useI18n();

  return (
    <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="category-modal">
        <div className="category-modal-header">
          <h2>{t("pwa.diet")}</h2>
          <button type="button" className="category-modal-close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="category-modal-body">
          <div className="pickup-day-row">
            <button type="button" className={`diet-pill-btn ${selected.includes("vegetarian") ? "active" : ""}`} onClick={() => onToggle("vegetarian")}>
              {t("pwa.vegetarian")}
            </button>
            <button type="button" className={`diet-pill-btn ${selected.includes("vegan") ? "active" : ""}`} onClick={() => onToggle("vegan")}>
              {t("pwa.vegan")}
            </button>
          </div>
        </div>
        <div className="category-modal-footer">
          <button type="button" className="btn secondary" disabled={selected.length === 0} onClick={onClear}>
            {t("common.clearFilters")}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t("common.apply")}
          </button>
        </div>
      </div>
    </div>
  );
}
