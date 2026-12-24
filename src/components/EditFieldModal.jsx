import { useState } from "react";

// Modale générique pour éditer UN champ du profil client ("Détails du
// compte") — texte libre/téléphone/date via <input>, ou choix unique via
// pastilles (réutilise le style de DietModal/.diet-pill-btn) pour Pays/
// Genre/Préférences alimentaires. Un seul composant pour les 6 champs
// plutôt que 6 écrans dédiés quasi identiques.
export default function EditFieldModal({ label, type = "text", value, options, onSave, onClose }) {
  const [val, setVal] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(nextVal) {
    setSaving(true);
    setError("");
    try {
      await onSave(nextVal || null);
      onClose();
    } catch (err) {
      setError(err.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="category-modal">
        <div className="category-modal-header">
          <h2>{label}</h2>
          <button type="button" className="category-modal-close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="category-modal-body">
          {options ? (
            <div className="pickup-day-row" style={{ flexWrap: "wrap" }}>
              {options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`diet-pill-btn ${val === opt.value ? "active" : ""}`}
                  style={{ flex: "0 1 auto" }}
                  onClick={() => {
                    setVal(opt.value);
                    handleSave(opt.value);
                  }}
                  disabled={saving}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="field">
              <input type={type} value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
            </div>
          )}
          {error && <p className="error-msg">{error}</p>}
        </div>
        {!options && (
          <div className="category-modal-footer">
            <button type="button" className="btn secondary" disabled={!value || saving} onClick={() => handleSave(null)}>
              Effacer
            </button>
            <button type="button" className="btn" disabled={saving} onClick={() => handleSave(val)}>
              {saving ? "…" : "Enregistrer"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
