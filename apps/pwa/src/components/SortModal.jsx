import { useI18n } from "@shared/lib/i18n.jsx";

const OPTIONS = [
  { key: "relevance", labelKey: "pwa.sortRelevance" },
  { key: "distance", labelKey: "pwa.sortDistance" },
  { key: "price", labelKey: "pwa.sortPrice" },
  { key: "rating", labelKey: "pwa.sortRating" },
];

// Filtre "Trier" (Parcourir) — remplace l'ancien <select> HTML par une
// liste radio façon TGTG (une case ronde remplie pour l'option active),
// toujours un choix unique contrairement à Régime.
export default function SortModal({ value, onChange, onClear, onClose }) {
  const { t } = useI18n();

  return (
    <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="category-modal">
        <div className="category-modal-header">
          <h2>{t("pwa.sort")}</h2>
          <button type="button" className="category-modal-close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="category-modal-body">
          <div className="sort-option-list">
            {OPTIONS.map((opt) => (
              <button key={opt.key} type="button" className="sort-option-row" onClick={() => onChange(opt.key)}>
                <span>{t(opt.labelKey)}</span>
                <span className={`sort-option-radio ${value === opt.key ? "active" : ""}`} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
        <div className="category-modal-footer">
          <button type="button" className="btn secondary" disabled={value === "relevance"} onClick={onClear}>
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
