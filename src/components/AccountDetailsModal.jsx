import { useI18n } from "../lib/i18n.jsx";

// "Détails du compte" (onglet Profil, bas de page façon TGTG) — regroupe ce
// qui vivait avant en permanence dans un panneau : email, notifications,
// langue, déconnexion.
export default function AccountDetailsModal({ user, lang, setLang, onNotifications, onLogout, onClose }) {
  const { t } = useI18n();

  return (
    <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="category-modal">
        <div className="category-modal-header">
          <h2>{t("pwa.accountDetails")}</h2>
          <button type="button" className="category-modal-close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="category-modal-body">
          {user && (
            <p className="page-sub" style={{ color: "var(--ink-dim)" }}>
              {t("pwa.loggedInAs")} <b>{user.email}</b>
            </p>
          )}
          {user && (
            <button type="button" className="btn secondary block" style={{ marginBottom: 14 }} onClick={onNotifications}>
              {t("pwa.notifications")}
            </button>
          )}
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: user ? 14 : 0 }}>
            <span className="page-sub" style={{ marginRight: 2 }}>
              {t("pwa.language")}
            </span>
            <button type="button" className={`nav-lang ${lang === "fr" ? "active" : ""}`} onClick={() => setLang("fr")}>
              FR
            </button>
            <button type="button" className={`nav-lang ${lang === "de" ? "active" : ""}`} onClick={() => setLang("de")}>
              DE
            </button>
          </div>
          {user && (
            <button type="button" className="btn secondary block" onClick={onLogout}>
              {t("common.logout")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
