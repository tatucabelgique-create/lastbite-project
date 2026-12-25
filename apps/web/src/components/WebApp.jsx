import { Suspense, lazy } from "react";
import { logout } from "@shared/lib/auth";
import BagCard from "@shared/components/BagCard.jsx";
import CookieConsent from "./CookieConsent.jsx";
import CustomerAuth from "@shared/components/CustomerAuth.jsx";
import LegalModal from "@shared/components/LegalModal.jsx";
import NotificationSettings from "@shared/components/NotificationSettings.jsx";
import ReviewForm from "@shared/components/ReviewForm.jsx";
import WaitlistBanner from "@shared/components/WaitlistBanner.jsx";
// Même lazy-loading que dans App.jsx — voir PwaApp.jsx pour le commentaire
// d'origine (évite de bundler Leaflet dans le chunk principal).
const MapView = lazy(() => import("@shared/components/MapView.jsx"));

// Extrait de App.jsx (étape 2 de la migration apps/web/apps/pwa/packages/shared,
// voir LASTBITE.md) : exactement le même JSX qu'avant (site vitrine +
// catalogue web classique), seul le wrapping en composant à part a changé.
export default function WebApp({
  availableOnly,
  bags,
  catalogView,
  favoriteIds,
  favoritesOnly,
  handleLocate,
  handleReserve,
  handleSearchChange,
  isAdmin,
  isCovered,
  lang,
  legalModal,
  locating,
  openReserve,
  paymentResult,
  ratings,
  reserveEmail,
  reserveError,
  reserveLoading,
  reserving,
  reviewSubmitted,
  search,
  selectSuggestion,
  setAvailableOnly,
  setCatalogView,
  setFavoritesOnly,
  setLang,
  setLegalModal,
  setMerchantIntent,
  setPaymentResult,
  setReserveEmail,
  setReserving,
  setReviewSubmitted,
  setShowCustomerAuth,
  setShowNotificationSettings,
  setShowSuggestions,
  setView,
  showCustomerAuth,
  showNotificationSettings,
  showSuggestions,
  sortedBags,
  suggestions,
  t,
  toggleFavorite,
  user,
  userPos,
  view,
}) {
  return (
    <div>
      <div className="header-block">
        <nav className="nav">
          <div className="nav-left">
            <div className="nav-search">
              <span>🔍</span>
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Ville"
              />
              {search && (
                <button type="button" onClick={() => handleSearchChange("")} title="Effacer">
                  ✕
                </button>
              )}
            </div>
          </div>

          <a href="#" className="nav-logo" onClick={(e) => e.preventDefault()}>
            <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="LastBite" />
          </a>

          <div className="nav-right">
            <button
              type="button"
              className="nav-link"
              onClick={() => {
                setMerchantIntent("register");
                setView("merchant");
              }}
            >
              Inscrivez votre commerce
            </button>
            <div className="nav-sep" />
            <button
              type="button"
              className="nav-link"
              onClick={() => {
                setMerchantIntent("login");
                setView("merchant");
              }}
            >
              Espace partenaire
            </button>
            <div className="nav-sep" />
            <button type="button" className="btn pill-white" disabled title="Bientôt disponible">
              Téléchargez l'application
            </button>
            <button type="button" className={`nav-lang ${lang === "fr" ? "active" : ""}`} onClick={() => setLang("fr")}>
              FR
            </button>
            <button type="button" className={`nav-lang ${lang === "de" ? "active" : ""}`} onClick={() => setLang("de")}>
              DE
            </button>
            <div className="nav-sep" />
            {isAdmin && (
              <button type="button" className="nav-link nav-auth" onClick={() => setView("admin")}>
                Admin
              </button>
            )}
            {user && (
              <button
                type="button"
                className="nav-link nav-auth"
                title="Notifications"
                onClick={() => setShowNotificationSettings(true)}
              >
                🔔
              </button>
            )}
            {user ? (
              <button type="button" className="nav-link nav-auth" onClick={logout}>
                Se déconnecter
              </button>
            ) : (
              <button type="button" className="nav-link nav-auth" onClick={() => setShowCustomerAuth(true)}>
                Se connecter
              </button>
            )}
          </div>
        </nav>

        <section className="hero">
          <div className="hero-grid">
            <div className="hero-text">
              <span className="eyebrow">Petits prix, zéro gaspi</span>
              <h1 className="page-title">{t("app.heroTitle")}</h1>
              <p className="page-sub">{t("app.heroSub")}</p>

              <div className="search-row">
                <div className="search-row-inner">
                  <span className="icon">🔍</span>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    placeholder="Bruxelles, Paris, Berlin…"
                  />
                  {search && (
                    <button type="button" onClick={() => handleSearchChange("")} title="Effacer">
                      ✕
                    </button>
                  )}
                </div>
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="suggestions">
                    {suggestions.map((place, i) => (
                      <li key={i}>
                        {/* onMouseDown plutôt que onClick : se déclenche avant le
                            onBlur de l'input, sinon la liste se ferme avant que le
                            clic ne soit traité. */}
                        <button type="button" onMouseDown={() => selectSuggestion(place)}>
                          {place.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button type="button" className="locate-btn" onClick={handleLocate} disabled={locating}>
                <span className="dot" /> {locating ? "Localisation…" : "Utiliser l'emplacement actuel"}
              </button>
            </div>
            <div className="hero-visual">
              {/* Photo Pexels (licence gratuite, usage commercial autorisé,
                  pas d'attribution requise) — en attendant une vraie photo
                  LastBite, voir https://www.pexels.com/photo/8165323/ */}
              <img
                src="https://images.pexels.com/photos/8165323/pexels-photo-8165323.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt=""
              />
            </div>
          </div>
        </section>
      </div>

      <div className="content">
        <div className="catalog-toolbar">
          <div className="view-toggle">
            <button type="button" className={catalogView === "list" ? "active" : ""} onClick={() => setCatalogView("list")}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
              Liste
            </button>
            <button type="button" className={catalogView === "map" ? "active" : ""} onClick={() => setCatalogView("map")}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20" />
                <line x1="9" y1="4" x2="9" y2="18" />
                <line x1="15" y1="6" x2="15" y2="20" />
              </svg>
              Carte
            </button>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            {user && (
              <button
                type="button"
                className={`filter-pill ${favoritesOnly ? "active" : ""}`}
                onClick={() => setFavoritesOnly((v) => !v)}
              >
                ♥ Mes favoris
              </button>
            )}
            <button
              type="button"
              className={`filter-pill ${availableOnly ? "active" : ""}`}
              onClick={() => setAvailableOnly((v) => !v)}
            >
              Afficher uniquement les articles disponibles
            </button>
          </div>
        </div>

        <div className="location-row">📍 {search || "Près de chez toi"}</div>
        <h2 className="content-heading">Sachets Surprise dans votre région</h2>

        {!isCovered ? (
          <div style={{ marginBottom: 24 }}>
            <WaitlistBanner cityQuery={search} lat={userPos?.lat} lng={userPos?.lng} />
          </div>
        ) : (
          sortedBags.length === 0 && (
            <div className="panel" style={{ marginBottom: 24 }}>
              <h2 style={{ marginBottom: 10 }}>{t("mission.title")}</h2>
              <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>
                {t("mission.text")}
              </p>
            </div>
          )
        )}

        {sortedBags.length > 0 && catalogView === "list" && (
          <div className="grid">
            {sortedBags.map((bag) => (
              <BagCard
                key={bag.id}
                bag={bag}
                onReserve={openReserve}
                rating={ratings[bag.merchant_id]}
                isFavorite={favoriteIds.has(bag.merchant_id)}
                onToggleFavorite={user ? toggleFavorite : undefined}
              />
            ))}
          </div>
        )}

        {sortedBags.length > 0 && catalogView === "map" && (
          <Suspense fallback={null}>
            <MapView bags={sortedBags} onReserve={openReserve} userPos={userPos} invalidateKey={catalogView} />
          </Suspense>
        )}

        {sortedBags.length === 0 && <p className="empty">{t("app.empty")}</p>}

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
      </div>

      {/* Footer façon TGTG (demandé par l'utilisateur sur capture d'écran) :
          grand wordmark de marque sur le même dégradé que .header-block
          (classe réutilisée telle quelle, pas redéfinie), liens discrets en
          dessous — plus de boutons-pilules ici, juste du texte comme le
          vrai TGTG. */}
      <footer className="header-block site-footer">
        {/* Vrai logo.svg (recoloré pour fond sombre en logo-light.svg — même
            tracés/lettrage, seul le navy devient crème ; le honey reste
            identique), pas une reconstitution en police système — demandé
            par l'utilisateur ("lastbite ne reprend pas la charte logo"). */}
        <img className="site-footer-logo" src={`${import.meta.env.BASE_URL}logo-light.svg`} alt="LastBite" />
        <nav className="footer-links">
          <button type="button" className="footer-link" onClick={() => setLegalModal("mentions")}>
            Mentions légales
          </button>
          <button type="button" className="footer-link" onClick={() => setLegalModal("confidentialite")}>
            Confidentialité
          </button>
          <button type="button" className="footer-link" onClick={() => setLegalModal("cguClients")}>
            CGU Clients
          </button>
          <button type="button" className="footer-link" onClick={() => setLegalModal("cguCommercants")}>
            CGU Commerçants
          </button>
          <button type="button" className="footer-link" onClick={() => setLegalModal("cookies")}>
            Cookies
          </button>
          {/* Liens internes réels (<a>, pas des boutons) vers les pages SEO
              statiques — aide un crawler à les découvrir sans dépendre
              uniquement du sitemap.xml. */}
          <a className="footer-link" href="/gaspillage-alimentaire-belgique.html">
            Gaspillage alimentaire en Belgique
          </a>
          <a className="footer-link" href="/gaspillage-alimentaire-france.html">
            Gaspillage alimentaire en France
          </a>
          <a className="footer-link" href="/lebensmittelverschwendung-deutschland.html">
            Lebensmittelverschwendung in Deutschland
          </a>
        </nav>
        <p className="footer-copy">© {new Date().getFullYear()} LastBite. By RELIEF.LU. Tous droits réservés.</p>
      </footer>

      <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
      <CookieConsent />
      {showCustomerAuth && <CustomerAuth onClose={() => setShowCustomerAuth(false)} />}
      {showNotificationSettings && user && (
        <NotificationSettings user={user} onClose={() => setShowNotificationSettings(false)} />
      )}
    </div>
  );
}
