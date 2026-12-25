import { logout } from "@shared/lib/auth";

// "Gestion de compte" — 2e écran du Profil, séparé de l'accueil par l'icône
// roue crantée (capture TGTG fournie par l'utilisateur : accueil épuré
// stats/dernière commande + cet écran distinct pour tous les réglages).
// Même pattern plein écran que ReservationsModal.jsx/AccountDetailsModal.jsx
// (classes .reservations-screen*), même liste à puces que l'ancien bloc
// unique de PwaApp.jsx (.settings-list/.settings-row), juste regroupée en
// sections et avec les lignes de la Phase 2/3 (Bons, Inviter des amis,
// Cartes de paiement) en "Bientôt disponible" tant qu'elles ne sont pas
// construites.
export default function AccountSettingsScreen({
  t,
  lang,
  setLang,
  user,
  onOpenAccountDetails,
  onOpenNotifications,
  onOpenPaymentMethods,
  onOpenVouchers,
  onOpenInviteFriends,
  onOpenRecommendBusiness,
  onOpenCustomerService,
  onOpenLegal,
  onClose,
}) {
  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.accountSettings")}</h2>
      </div>
      <div className="reservations-screen-body">
        <h3 className="settings-section-title">{t("pwa.settingsSection.params")}</h3>
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="settings-list">
            {user && (
              <button type="button" className="settings-row" onClick={onOpenAccountDetails}>
                <span className="settings-row-text">
                  <b>{t("pwa.accountDetails")}</b>
                </span>
                <span className="settings-row-chevron">›</span>
              </button>
            )}
            {user ? (
              <button type="button" className="settings-row" onClick={onOpenPaymentMethods}>
                <span className="settings-row-text">
                  <b>{t("pwa.paymentMethods.title")}</b>
                </span>
                <span className="settings-row-chevron">›</span>
              </button>
            ) : (
              <button type="button" className="settings-row" disabled>
                <span className="settings-row-text">
                  <b>{t("pwa.paymentMethods.title")}</b>
                </span>
              </button>
            )}
            {user ? (
              <button type="button" className="settings-row" onClick={onOpenVouchers}>
                <span className="settings-row-text">
                  <b>{t("pwa.vouchers.title")}</b>
                </span>
                <span className="settings-row-chevron">›</span>
              </button>
            ) : (
              <button type="button" className="settings-row" disabled>
                <span className="settings-row-text">
                  <b>{t("pwa.vouchers.title")}</b>
                </span>
              </button>
            )}
            {user && (
              <button type="button" className="settings-row" onClick={onOpenNotifications}>
                <span className="settings-row-text">
                  <b>{t("pwa.notifications")}</b>
                </span>
                <span className="settings-row-chevron">›</span>
              </button>
            )}
            <button type="button" className="settings-row" onClick={() => setLang(lang === "fr" ? "de" : "fr")}>
              <span className="settings-row-text">
                <b>{t("pwa.language")}</b>
                <small>{lang === "fr" ? "Français" : "Deutsch"}</small>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
          </div>
        </div>

        <h3 className="settings-section-title">{t("pwa.settingsSection.community")}</h3>
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="settings-list">
            {user ? (
              <button type="button" className="settings-row" onClick={onOpenInviteFriends}>
                <span className="settings-row-text">
                  <b>{t("pwa.referral.title")}</b>
                </span>
                <span className="settings-row-chevron">›</span>
              </button>
            ) : (
              <button type="button" className="settings-row" disabled>
                <span className="settings-row-text">
                  <b>{t("pwa.referral.title")}</b>
                </span>
              </button>
            )}
            <button type="button" className="settings-row" onClick={onOpenRecommendBusiness}>
              <span className="settings-row-text">
                <b>{t("pwa.recommendBusiness")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
          </div>
        </div>

        <h3 className="settings-section-title">{t("pwa.settingsSection.support")}</h3>
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="settings-list">
            <button type="button" className="settings-row" onClick={onOpenCustomerService}>
              <span className="settings-row-text">
                <b>{t("pwa.customerService")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
            {/* Lien réel (pas un état local) : le formulaire d'inscription
                commerçant n'existe que côté apps/web — voir WebRoot.jsx qui
                lit ?view=merchant&intent=register pour ouvrir directement
                le formulaire plutôt que l'écran de connexion. */}
            <a className="settings-row" href="/?view=merchant&intent=register">
              <span className="settings-row-text">
                <b>{t("pwa.becomeAMerchant")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </a>
          </div>
        </div>

        <h3 className="settings-section-title">{t("pwa.settingsSection.other")}</h3>
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="settings-list">
            <button type="button" className="settings-row" onClick={() => onOpenLegal("mentions")}>
              <span className="settings-row-text">
                <b>{t("common.legalMentions")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
            <button type="button" className="settings-row" onClick={() => onOpenLegal("confidentialite")}>
              <span className="settings-row-text">
                <b>{t("common.confidentiality")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
            <button type="button" className="settings-row" onClick={() => onOpenLegal("cguClients")}>
              <span className="settings-row-text">
                <b>{t("common.cguClients")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
            <button type="button" className="settings-row" onClick={() => onOpenLegal("cookies")}>
              <span className="settings-row-text">
                <b>{t("common.cookies")}</b>
              </span>
              <span className="settings-row-chevron">›</span>
            </button>
          </div>
        </div>

        {user && (
          <button type="button" className="btn secondary block" onClick={logout}>
            {t("common.logout")}
          </button>
        )}
      </div>
    </div>
  );
}
