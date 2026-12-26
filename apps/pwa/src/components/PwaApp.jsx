import { Suspense, lazy } from "react";
import { logout } from "@shared/lib/auth";
import { getCustomerReservations } from "@shared/lib/reservations";
import { isPushSupported } from "@shared/lib/push";
import { saveMyProfileField } from "@shared/lib/customerProfile";
import InstallPrompt from "./InstallPrompt.jsx";
import BagCard from "@shared/components/BagCard.jsx";
import BagCarousel from "./BagCarousel.jsx";
import BottomNav from "./BottomNav.jsx";
import CustomerAuth from "@shared/components/CustomerAuth.jsx";
import CustomerServiceModal from "./CustomerServiceModal.jsx";
import DietModal from "./DietModal.jsx";
import LegalModal from "@shared/components/LegalModal.jsx";
import NotificationSettings from "@shared/components/NotificationSettings.jsx";
import PickupTimeModal from "./PickupTimeModal.jsx";
import RecommendBusinessModal from "./RecommendBusinessModal.jsx";
import ReservationsModal from "./ReservationsModal.jsx";
import EconomiesScreen from "./EconomiesScreen.jsx";
import ReviewForm from "@shared/components/ReviewForm.jsx";
import SortModal from "./SortModal.jsx";
import AccountDetailsModal from "./AccountDetailsModal.jsx";
import AccountSettingsScreen from "./AccountSettingsScreen.jsx";
import VouchersScreen from "./VouchersScreen.jsx";
import InviteFriendsScreen from "./InviteFriendsScreen.jsx";
import PaymentMethodsScreen from "./PaymentMethodsScreen.jsx";
import WaitlistBanner from "@shared/components/WaitlistBanner.jsx";
// Même lazy-loading que dans App.jsx — ne charge Leaflet que si l'onglet
// Carte est effectivement ouvert (voir le commentaire d'origine sur
// l'import de MapView dans App.jsx).
const MapView = lazy(() => import("@shared/components/MapView.jsx"));

// Extrait de App.jsx (étape 2 de la migration apps/web/apps/pwa/packages/shared,
// voir LASTBITE.md) : exactement le même JSX qu'avant, seul le wrapping en
// composant à part a changé — aucun changement de comportement. Tout l'état
// reste possédé par App.jsx et arrive ici en props.
export default function PwaApp({
  aSauverBientot,
  activeCategory,
  availablePwaCategories,
  availableSubcategoryGroups,
  bags,
  browseBags,
  browseDiet,
  browseNowOnly,
  browsePickupDay,
  browsePickupFrom,
  browsePickupTo,
  browseSort,
  browseSubcategory,
  browseView,
  customerProfile,
  favoriteBags,
  favoriteIds,
  handleLocate,
  handleReserve,
  handleSearchChange,
  isAdmin,
  isCovered,
  isStandalone,
  lang,
  legalModal,
  locating,
  myReservations,
  openReserve,
  paymentResult,
  publicTab,
  pushSubscribed,
  pwaBags,
  ratings,
  reservationStats,
  reserveEmail,
  reserveError,
  reserveLoading,
  reserving,
  reviewSubmitted,
  search,
  selectSuggestion,
  selectedSubcategoryLabel,
  setActiveCategory,
  setBrowseDiet,
  setBrowseNowOnly,
  setBrowsePickupDay,
  setBrowsePickupFrom,
  setBrowsePickupTo,
  setBrowseSort,
  setBrowseSubcategory,
  setBrowseView,
  setCustomerProfile,
  setLang,
  setLegalModal,
  setMyReservations,
  setPaymentResult,
  setPublicTab,
  setReserveEmail,
  setReserving,
  setReviewSubmitted,
  setShowAccountModal,
  setShowAccountSettings,
  setShowCategoryModal,
  setShowEconomies,
  setShowInviteFriends,
  setShowPaymentMethods,
  setShowVouchers,
  setShowCustomerAuth,
  setShowCustomerServiceModal,
  setShowDietModal,
  setShowLocationPicker,
  setShowNotificationSettings,
  setShowPickupTimeModal,
  setShowRecommendModal,
  setShowReservationsModal,
  setShowSortModal,
  showAccountModal,
  showAccountSettings,
  showCategoryModal,
  showEconomies,
  showInviteFriends,
  showPaymentMethods,
  showVouchers,
  showCustomerAuth,
  showCustomerServiceModal,
  showDietModal,
  showLocationPicker,
  showNotificationSettings,
  showPickupTimeModal,
  showRecommendModal,
  showReservationsModal,
  showSortModal,
  suggestions,
  t,
  toggleFavorite,
  topsAProximite,
  user,
  userPos,
}) {
  return (
    <div className="pwa-shell">
      <InstallPrompt />
      <div className="pwa-topbar">
        <button type="button" className="location-selector" onClick={() => setShowLocationPicker((v) => !v)}>
          <span className="location-selector-icon">📍</span>
          <span className="location-selector-text">
            <small>{t("pwa.locationSelected")}</small>
            <b>{search || t("common.nearMe")}</b>
          </span>
          <span className="location-selector-chevron">{showLocationPicker ? "▲" : "▼"}</span>
        </button>
        {showLocationPicker && (
          <div className="location-picker">
            <div className="search-row-inner">
              <span className="icon">🔍</span>
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t("common.searchCities")}
                autoFocus
              />
              {search && (
                <button type="button" onClick={() => handleSearchChange("")} title={t("common.clear")}>
                  ✕
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <ul className="suggestions" style={{ position: "static", boxShadow: "none" }}>
                {suggestions.map((place, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        selectSuggestion(place);
                        setShowLocationPicker(false);
                      }}
                    >
                      {place.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="locate-btn" onClick={handleLocate} disabled={locating}>
              <span className="dot" /> {locating ? t("common.locating") : t("common.useCurrentLocation")}
            </button>
          </div>
        )}
      </div>

      <div className="pwa-content">
        {publicTab === "decouvrir" && (
          <>
            {!isCovered && (
              <div style={{ marginBottom: 20 }}>
                <WaitlistBanner cityQuery={search} lat={userPos?.lat} lng={userPos?.lng} />
              </div>
            )}

            <div className="category-row">
              <button type="button" className={`category-chip ${!activeCategory ? "active" : ""}`} onClick={() => setActiveCategory(null)}>
                <span className="category-chip-icon">🛍️</span>
                {t("category.all")}
              </button>
              {availablePwaCategories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`category-chip ${activeCategory === c.key ? "active" : ""}`}
                  onClick={() => setActiveCategory(activeCategory === c.key ? null : c.key)}
                >
                  <span className="category-chip-icon">{c.emoji}</span>
                  {t(c.labelKey)}
                </button>
              ))}
            </div>

            {pwaBags.length === 0 ? (
              <p className="empty">{t("app.empty")}</p>
            ) : (
              <>
                <BagCarousel
                  title={t("pwa.nearbyTop")}
                  bags={topsAProximite}
                  onReserve={openReserve}
                  ratings={ratings}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={user ? toggleFavorite : undefined}
                />
                <BagCarousel
                  title={t("pwa.closingSoon")}
                  bags={aSauverBientot}
                  onReserve={openReserve}
                  ratings={ratings}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={user ? toggleFavorite : undefined}
                />
              </>
            )}
          </>
        )}

        {publicTab === "parcourir" && (
          <div className="browse-tab">
            <div className="search-row-inner browse-search">
              <span className="icon">🔍</span>
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t("pwa.searchPlacesOffers")}
              />
              {search && (
                <button type="button" onClick={() => handleSearchChange("")} title={t("common.clear")}>
                  ✕
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <ul className="suggestions" style={{ position: "static", boxShadow: "none", margin: "6px 0 0" }}>
                {suggestions.map((place, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => selectSuggestion(place)}>
                      {place.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="browse-filters">
              <button
                type="button"
                className={`category-filter-btn ${browseSubcategory ? "active" : ""}`}
                onClick={() => setShowCategoryModal(true)}
              >
                {selectedSubcategoryLabel ? `${selectedSubcategoryLabel.emoji} ${t(selectedSubcategoryLabel.labelKey)}` : t("pwa.category")}
              </button>
              <button
                type="button"
                className={`category-filter-btn ${browsePickupDay ? "active" : ""}`}
                onClick={() => setShowPickupTimeModal(true)}
              >
                {browsePickupDay === "today" ? t("pwa.today") : browsePickupDay === "tomorrow" ? t("pwa.tomorrow") : t("pwa.pickupTime")}
              </button>
              <button
                type="button"
                className={`category-filter-btn ${browseDiet.length > 0 ? "active" : ""}`}
                onClick={() => setShowDietModal(true)}
              >
                {t("pwa.diet")}
              </button>
              <button
                type="button"
                className={`filter-pill ${browseNowOnly ? "active" : ""}`}
                onClick={() => setBrowseNowOnly((v) => !v)}
              >
                {t("category.now")}
              </button>
              <button
                type="button"
                className={`category-filter-btn ${browseSort !== "relevance" ? "active" : ""}`}
                onClick={() => setShowSortModal(true)}
              >
                {t("pwa.sort")}
              </button>
            </div>

            <div className="browse-body">
              {browseBags.length === 0 ? (
                <p className="empty">{t("app.empty")}</p>
              ) : browseView === "map" ? (
                <Suspense fallback={null}>
                  <MapView bags={browseBags} onReserve={openReserve} userPos={userPos} invalidateKey={browseView} />
                </Suspense>
              ) : (
                <div className="grid">
                  {browseBags.map((bag) => (
                    <BagCard
                      key={bag.id}
                      bag={bag}
                      onReserve={openReserve}
                      rating={ratings[bag.merchant_id]}
                      isFavorite={favoriteIds.has(bag.merchant_id)}
                      onToggleFavorite={user ? toggleFavorite : undefined}
                      showReserveButton
                    />
                  ))}
                </div>
              )}

              {browseBags.length > 0 && (
                <button
                  type="button"
                  className="map-list-toggle"
                  onClick={() => setBrowseView(browseView === "map" ? "list" : "map")}
                >
                  {browseView === "map" ? (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <line x1="4" y1="6" x2="20" y2="6" />
                        <line x1="4" y1="12" x2="20" y2="12" />
                        <line x1="4" y1="18" x2="20" y2="18" />
                      </svg>
                      {t("common.list")}
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                        <polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20" />
                        <line x1="9" y1="4" x2="9" y2="18" />
                        <line x1="15" y1="6" x2="15" y2="20" />
                      </svg>
                      {t("common.map")}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {publicTab === "favoris" && (
          <>
            <h2 className="content-heading">{t("pwa.myFavorites")}</h2>

            {/* "Épuisé ? Recevoir une notification" (demandé par
                l'utilisateur sur capture TGTG) — n'avertit de rien de
                nouveau niveau backend : ouvre le même réglage push déjà
                construit (NotificationSettings.jsx, abonnement par
                commerçant favori + notify-new-bag). Masqué une fois déjà
                abonné, puisque la fonctionnalité qu'il annonce est alors
                déjà active. */}
            {isPushSupported() && pushSubscribed !== true && (
              <button
                type="button"
                className="restock-banner"
                onClick={() => (user ? setShowNotificationSettings(true) : setShowCustomerAuth(true))}
              >
                <div className="restock-banner-text">
                  <span className="restock-banner-badge">{t("pwa.restockNew")}</span>
                  <h3>{t("pwa.restockTitle")}</h3>
                  <p>{t("pwa.restockText")}</p>
                </div>
                <span className="restock-banner-arrow">→</span>
              </button>
            )}

            {favoriteBags.length === 0 ? (
              <p className="empty">{t("pwa.noFavorites")}</p>
            ) : (
              <div className="grid">
                {favoriteBags.map((bag) => (
                  <BagCard
                    key={bag.id}
                    bag={bag}
                    onReserve={openReserve}
                    rating={ratings[bag.merchant_id]}
                    isFavorite
                    onToggleFavorite={toggleFavorite}
                    showReserveButton
                  />
                ))}
              </div>
            )}
          </>
        )}

        {publicTab === "profil" && (
          <div className="profile-tab">
            <div className="profile-tab-header">
              <h2 className="content-heading" style={{ marginBottom: 0 }}>
                {t("pwa.profileGreeting")}
              </h2>
              {/* Icône roue crantée façon TGTG (capture fournie par
                  l'utilisateur) : ouvre un 2e écran "Gestion de compte"
                  séparé plutôt que de tout garder en vrac ici — voir
                  AccountSettingsScreen.jsx. */}
              <button
                type="button"
                className="profile-settings-btn"
                onClick={() => setShowAccountSettings(true)}
                aria-label={t("pwa.accountSettings")}
              >
                {/* Icône trait (pas l'emoji ⚙️, trop coloré/mal calibré selon
                    les plateformes) — même convention que les icônes
                    Liste/Carte de WebApp.jsx : currentColor, 24x24,
                    strokeWidth 2. */}
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
                </svg>
              </button>
            </div>

            {user && reservationStats && (
              <div className="profile-stats-row">
                {/* Les 3 stats sont cliquables (capture TGTG fournie par
                    l'utilisateur) : Réservations et Commerces ouvrent toutes
                    les deux la même liste de commandes (pas de concept
                    "par commerçant" séparé chez TGTG non plus pour celle-ci,
                    confirmé par l'utilisateur), Économisé ouvre l'écran
                    dédié dégradé par mois. */}
                <button type="button" className="profile-stat" onClick={() => setShowReservationsModal(true)}>
                  <b>{reservationStats.orderCount}</b>
                  <span>{t("pwa.statOrders")}</span>
                </button>
                <button type="button" className="profile-stat" onClick={() => setShowReservationsModal(true)}>
                  <b>{reservationStats.merchantCount}</b>
                  <span>{t("pwa.statMerchants")}</span>
                </button>
                <button type="button" className="profile-stat" onClick={() => setShowEconomies(true)}>
                  <b>{(reservationStats.savedCents / 100).toFixed(2)} €</b>
                  <span>{t("pwa.statSaved")}</span>
                </button>
              </div>
            )}

            {/* Bannière parrainage façon TGTG (capture fournie par
                l'utilisateur) : photo de la landing LastBite réutilisée
                telle quelle, flèche en bas à droite ouvre
                InviteFriendsScreen.jsx (déjà existant, juste redessiné). */}
            {user && (
              <button type="button" className="referral-banner" onClick={() => setShowInviteFriends(true)}>
                <div className="referral-banner-text">
                  <h3>{t("pwa.referral.bannerTitle")}</h3>
                  <p>{t("pwa.referral.bannerText")}</p>
                </div>
                <div
                  className="referral-banner-photo"
                  style={{ backgroundImage: "url('https://images.pexels.com/photos/8165323/pexels-photo-8165323.jpeg?auto=compress&cs=tinysrgb&w=800')" }}
                >
                  <span className="referral-banner-arrow" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </span>
                </div>
              </button>
            )}

            {user && (
              <div className="panel">
                <div className="row" style={{ marginBottom: 10 }}>
                  <h2 style={{ marginBottom: 0 }}>{t("pwa.myReservations")}</h2>
                  {myReservations?.length > 0 && (
                    <button type="button" className="link-btn" onClick={() => setShowReservationsModal(true)}>
                      {t("pwa.seeAll")}
                    </button>
                  )}
                </div>
                {myReservations === null && <p className="page-sub">{t("app.loading")}</p>}
                {myReservations?.length === 0 && <p className="page-sub">{t("pwa.noReservations")}</p>}
                {myReservations?.slice(0, 1).map((r) => {
                  const alreadyReviewed = r.reviews?.[0]?.rating;
                  return (
                    <div key={r.id} className="my-bag">
                      <div className="info">
                        <b>{r.bags?.merchants?.business_name ?? r.bags?.title ?? "—"}</b>
                        <span>
                          {r.bags?.title} · {r.quantity} × · {t("pwa.pickupCode")} <b>{r.pickup_code}</b>
                        </span>
                        <span style={{ display: "flex", gap: 6, marginTop: 6 }}>
                          <span className={`chip-pill chip-${r.payment_status}`}>{t(`pwa.paymentStatus.${r.payment_status}`)}</span>
                          <span className={`chip-pill chip-${r.status}`}>{t(`pwa.resaStatus.${r.status}`)}</span>
                        </span>
                        {r.payment_status === "paid" &&
                          r.status !== "cancelled" &&
                          (alreadyReviewed ? (
                            <span className="profile-review-given">
                              {"★".repeat(alreadyReviewed)}
                              {"☆".repeat(5 - alreadyReviewed)}
                            </span>
                          ) : (
                            <ReviewForm
                              reservationId={r.id}
                              merchantId={r.bags.merchant_id}
                              onDone={() => getCustomerReservations(user.id).then(setMyReservations)}
                            />
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!user && (
              <div className="panel">
                <p className="page-sub" style={{ color: "var(--ink-dim)" }}>
                  {t("pwa.loginPrompt")}
                </p>
                <button type="button" className="btn block" onClick={() => setShowCustomerAuth(true)}>
                  {t("common.login")}
                </button>
              </div>
            )}

            {isAdmin && (
              <div className="panel">
                {/* Avant la scission apps/web/apps/pwa (étape 4, voir LASTBITE.md),
                    ce bouton appelait setView("admin") en local — l'admin et le
                    PWA client partageaient le même bundle. Devenus 2 apps
                    déployées séparément, le panneau admin n'existe plus que
                    côté apps/web : navigation réelle plutôt qu'un changement
                    d'état local désormais impossible. */}
                <a href="/?view=admin" className="btn secondary block" style={{ textAlign: "center" }}>
                  {t("common.admin")}
                </a>
              </div>
            )}

          </div>
        )}

        {publicTab === "aide" && (
          <div className="help-tab">
            <h2 className="content-heading">{t("common.help")}</h2>
            <div className="panel">
              <h2 style={{ marginBottom: 10 }}>{t("mission.title")}</h2>
              <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>
                {t("mission.text")}
              </p>
            </div>
            <div className="panel">
              <h2 style={{ marginBottom: 10 }}>{t("pwa.faqTitle")}</h2>
              {/* Même pattern que relief.lu (HelpFaqModal.jsx) : <details>/
                  <summary> natifs, "+" visible / "–" une fois déplié (voir
                  .help-faq en CSS) — pas de JS de toggle à écrire, le
                  navigateur gère l'ouverture/fermeture tout seul. Contenu
                  repris à l'identique de relief.lu (HelpFaqModal.jsx, fr ET
                  de), y compris la réponse 5 qui décrit une annulation
                  self-service non encore construite côté LastBite (signalé,
                  l'utilisateur a confirmé vouloir garder le texte tel
                  quel). */}
              <div className="help-faq">
                <details>
                  <summary>{t("pwa.faq.q1")}</summary>
                  <p className="page-sub" style={{ color: "var(--ink-dim)" }}>{t("pwa.faq.a1")}</p>
                </details>
                <details>
                  <summary>{t("pwa.faq.q2")}</summary>
                  <p className="page-sub" style={{ color: "var(--ink-dim)" }}>{t("pwa.faq.a2")}</p>
                </details>
                <details>
                  <summary>{t("pwa.faq.q3")}</summary>
                  <p className="page-sub" style={{ color: "var(--ink-dim)" }}>{t("pwa.faq.a3")}</p>
                </details>
                <details>
                  <summary>{t("pwa.faq.q4")}</summary>
                  <p className="page-sub" style={{ color: "var(--ink-dim)" }}>{t("pwa.faq.a4")}</p>
                </details>
                <details>
                  <summary>{t("pwa.faq.q5")}</summary>
                  <p className="page-sub" style={{ color: "var(--ink-dim)" }}>{t("pwa.faq.a5")}</p>
                </details>
              </div>
            </div>
            <div className="panel">
              <h2 style={{ marginBottom: 10 }}>{t("pwa.contactUs")}</h2>
              <p className="page-sub" style={{ color: "var(--ink-dim)" }}>
                <a href="mailto:contact@lastbite.eu">contact@lastbite.eu</a>
              </p>
            </div>
            <div className="panel">
              <h2 style={{ marginBottom: 10 }}>{t("pwa.legalInfo")}</h2>
              <div className="footer-links" style={{ justifyContent: "flex-start" }}>
                <button type="button" className="footer-link" style={{ color: "var(--ink-dim)" }} onClick={() => setLegalModal("mentions")}>
                  {t("common.legalMentions")}
                </button>
                <button type="button" className="footer-link" style={{ color: "var(--ink-dim)" }} onClick={() => setLegalModal("confidentialite")}>
                  {t("common.confidentiality")}
                </button>
                <button type="button" className="footer-link" style={{ color: "var(--ink-dim)" }} onClick={() => setLegalModal("cguClients")}>
                  {t("common.cguClients")}
                </button>
                <button type="button" className="footer-link" style={{ color: "var(--ink-dim)" }} onClick={() => setLegalModal("cookies")}>
                  {t("common.cookies")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <BottomNav active={publicTab} onChange={setPublicTab} />

      {reserving && (
        <div className="overlay open" onClick={(e) => e.target === e.currentTarget && setReserving(null)}>
          <div className="modal">
            <button type="button" className="close" onClick={() => setReserving(null)}>
              ✕
            </button>
            <form onSubmit={handleReserve}>
              <h2>Réserver "{reserving.title}"</h2>
              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={reserveEmail}
                  onChange={(e) => setReserveEmail(e.target.value)}
                  placeholder="ton@email.com"
                />
              </div>
              {reserveError && <p className="error-msg">{reserveError}</p>}
              <button type="submit" className="btn block" disabled={reserveLoading} style={{ marginTop: 4 }}>
                {reserveLoading ? "…" : "Payer"}
              </button>
            </form>
          </div>
        </div>
      )}

      {paymentResult && (
        <div className="overlay open">
          <div className="modal" style={{ textAlign: "center" }}>
            <button type="button" className="close" onClick={() => setPaymentResult(null)}>
              ✕
            </button>
            {paymentResult.status === "paid" && (
              <>
                <h2>Réservation confirmée</h2>
                <p className="desc">Présente ce code au retrait :</p>
                <div className="code-box">
                  <div className="code">{paymentResult.pickup_code}</div>
                  <div className="code-label">Code de retrait</div>
                </div>
                {user && !reviewSubmitted && (
                  <ReviewForm
                    reservationId={paymentResult.reservationId}
                    merchantId={paymentResult.merchantId}
                    onDone={() => setReviewSubmitted(true)}
                  />
                )}
                {reviewSubmitted && <p className="success-msg">Merci pour ton avis !</p>}
              </>
            )}
            {paymentResult.status === "cancelled" && <p className="desc">Paiement annulé — ton panier a été libéré.</p>}
            {paymentResult.status === "pending" && <p className="desc">Paiement en cours de confirmation, réessaie dans un instant.</p>}
            {paymentResult.status === "error" && (
              <p className="desc">Une erreur est survenue, contacte-nous si le paiement a bien été débité.</p>
            )}
            <button type="button" className="btn block" style={{ marginTop: 12 }} onClick={() => setPaymentResult(null)}>
              Fermer
            </button>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="category-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowCategoryModal(false)}>
          <div className="category-modal">
            <div className="category-modal-header">
              <h2>{t("pwa.category")}</h2>
              <button type="button" className="category-modal-close" onClick={() => setShowCategoryModal(false)} aria-label="Fermer">
                ✕
              </button>
            </div>
            <div className="category-modal-body">
              {availableSubcategoryGroups.length === 0 ? (
                <p className="empty">{t("app.empty")}</p>
              ) : (
                availableSubcategoryGroups.map((group) => (
                  <div key={group.key} className="category-group">
                    <h3>{t(group.labelKey)}</h3>
                    <div className="category-pills-grid">
                      {group.items.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          className={`category-pill-option ${browseSubcategory === item.key ? "active" : ""}`}
                          onClick={() => setBrowseSubcategory(browseSubcategory === item.key ? "" : item.key)}
                        >
                          <span className="emoji">{item.emoji}</span>
                          {t(item.labelKey)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="category-modal-footer">
              <button type="button" className="btn secondary" disabled={!browseSubcategory} onClick={() => setBrowseSubcategory("")}>
                {t("common.clearFilters")}
              </button>
              <button type="button" className="btn" onClick={() => setShowCategoryModal(false)}>
                {t("common.apply")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPickupTimeModal && (
        <PickupTimeModal
          day={browsePickupDay}
          from={browsePickupFrom}
          to={browsePickupTo}
          onDayChange={setBrowsePickupDay}
          onFromChange={setBrowsePickupFrom}
          onToChange={setBrowsePickupTo}
          onClear={() => {
            setBrowsePickupDay(null);
            setBrowsePickupFrom(0);
            setBrowsePickupTo(0);
          }}
          onClose={() => setShowPickupTimeModal(false)}
        />
      )}

      {showDietModal && (
        <DietModal
          selected={browseDiet}
          onToggle={(tag) => setBrowseDiet((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))}
          onClear={() => setBrowseDiet([])}
          onClose={() => setShowDietModal(false)}
        />
      )}

      {showSortModal && (
        <SortModal
          value={browseSort}
          onChange={setBrowseSort}
          onClear={() => setBrowseSort("relevance")}
          onClose={() => setShowSortModal(false)}
        />
      )}

      {showReservationsModal && myReservations && (
        <ReservationsModal
          reservations={myReservations}
          onReviewDone={() => getCustomerReservations(user.id).then(setMyReservations).catch(() => {})}
          onClose={() => setShowReservationsModal(false)}
        />
      )}

      {showEconomies && myReservations && reservationStats && (
        <EconomiesScreen
          reservations={myReservations}
          lang={lang}
          totalSavedCents={reservationStats.savedCents}
          onClose={() => setShowEconomies(false)}
        />
      )}

      {showAccountSettings && (
        <AccountSettingsScreen
          t={t}
          lang={lang}
          setLang={setLang}
          user={user}
          onOpenAccountDetails={() => setShowAccountModal(true)}
          onOpenNotifications={() => setShowNotificationSettings(true)}
          onOpenPaymentMethods={() => setShowPaymentMethods(true)}
          onOpenVouchers={() => setShowVouchers(true)}
          onOpenInviteFriends={() => setShowInviteFriends(true)}
          onOpenRecommendBusiness={() => setShowRecommendModal(true)}
          onOpenCustomerService={() => setShowCustomerServiceModal(true)}
          onOpenLegal={(type) => setLegalModal(type)}
          onClose={() => setShowAccountSettings(false)}
        />
      )}

      {showVouchers && user && <VouchersScreen t={t} userId={user.id} onClose={() => setShowVouchers(false)} />}

      {showPaymentMethods && user && (
        <PaymentMethodsScreen t={t} onClose={() => setShowPaymentMethods(false)} />
      )}

      {showInviteFriends && user && (
        <InviteFriendsScreen
          t={t}
          userId={user.id}
          onClose={() => setShowInviteFriends(false)}
          onOpenLegal={(type) => setLegalModal(type)}
          onOpenNotifications={() => setShowNotificationSettings(true)}
        />
      )}

      {showAccountModal && (
        <AccountDetailsModal
          user={user}
          profile={customerProfile}
          onFieldSave={async (field, value) => {
            await saveMyProfileField(user.id, field, value);
            setCustomerProfile((p) => ({ ...(p || { id: user.id }), [field]: value }));
          }}
          onClose={() => setShowAccountModal(false)}
        />
      )}

      {showRecommendModal && <RecommendBusinessModal userId={user?.id} onClose={() => setShowRecommendModal(false)} />}

      {showCustomerServiceModal && (
        <CustomerServiceModal latestReservation={myReservations?.[0]} onClose={() => setShowCustomerServiceModal(false)} />
      )}

      <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
      {showCustomerAuth && <CustomerAuth onClose={() => setShowCustomerAuth(false)} />}
      {showNotificationSettings && user && (
        <NotificationSettings user={user} onClose={() => setShowNotificationSettings(false)} />
      )}
    </div>
  );
}
