import { useI18n } from "@shared/lib/i18n.jsx";

// Barre de navigation basse façon app TGTG (demandée par l'utilisateur sur
// capture d'écran de la vraie app) — remplace l'ancienne nav du haut
// (liens commerçant/langue/compte, désormais regroupés dans l'onglet
// Profil) comme navigation principale de la partie cliente publique.
// N'apparaît jamais sur les vues Commerçant/Admin (même logique d'accès
// que l'ancienne nav : ces espaces restent accessibles depuis l'onglet
// Profil, pas depuis cette barre).
// Labels passés via t() (pas en dur) — appelé depuis le composant, pas au
// niveau module, pour réagir au changement de langue.
function buildTabs(t) { return [
  {
    key: "decouvrir",
    label: t("common.discover"),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    ),
  },
  {
    key: "parcourir",
    label: t("common.browse"),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20" />
        <line x1="9" y1="4" x2="9" y2="18" />
        <line x1="15" y1="6" x2="15" y2="20" />
      </svg>
    ),
  },
  {
    key: "favoris",
    label: t("common.favorites"),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    ),
  },
  {
    key: "profil",
    label: t("common.profile"),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.42 3.58-7 8-7s8 2.58 8 7" />
      </svg>
    ),
  },
  {
    key: "aide",
    label: t("common.help"),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 2-3 4" />
        <line x1="12" y1="17" x2="12" y2="17" />
      </svg>
    ),
  },
]; }

export default function BottomNav({ active, onChange }) {
  const { t } = useI18n();
  const TABS = buildTabs(t);
  return (
    <nav className="bottom-nav">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          className={`bottom-nav-item ${active === tab.key ? "active" : ""}`}
          onClick={() => onChange(tab.key)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
