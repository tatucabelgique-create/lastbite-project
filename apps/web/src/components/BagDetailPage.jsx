import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useI18n } from "@shared/lib/i18n.jsx";
import LegalModal from "@shared/components/LegalModal.jsx";
import CookieConsent from "./CookieConsent.jsx";

// Fiche dédiée par panier (voir LASTBITE.md, "page dédiée par panier") :
// calquée sur la page produit du vrai TGTG montrée par l'utilisateur — la
// réservation ne se fait plus ici, seulement via le QR code qui renvoie
// vers /app/ (la PWA installée). C'est la seule route de apps/web : le
// reste de la vitrine reste piloté par état, pas par URL (voir WebRoot.jsx).
function formatPickupWindow(startISO, endISO) {
  const opts = { hour: "2-digit", minute: "2-digit" };
  return new Date(startISO).toLocaleTimeString("fr-FR", opts) + " – " + new Date(endISO).toLocaleTimeString("fr-FR", opts);
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function isTomorrow(iso) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return new Date(iso).toDateString() === tomorrow.toDateString();
}

export default function BagDetailPage({ core }) {
  const { bagId } = useParams();
  const { t } = useI18n();
  const { bags, ratings, legalModal, setLegalModal } = core;

  if (bags === null) {
    return <p style={{ textAlign: "center", marginTop: 60 }}>{t("app.loading")}</p>;
  }

  const bag = bags.find((b) => String(b.id) === bagId);

  if (!bag) {
    return (
      <div className="content" style={{ maxWidth: 560, margin: "0 auto", textAlign: "center", paddingTop: 80 }}>
        <p className="page-sub">{t("bagDetail.notFound")}</p>
        <Link to="/" className="btn">
          {t("bagDetail.backToSearch")}
        </Link>
      </div>
    );
  }

  const soldOut = bag.status === "sold_out" || bag.quantity_left <= 0 || new Date(bag.pickup_end).getTime() <= Date.now();
  const sellingFast = !soldOut && bag.quantity_total > 1 && (bag.quantity_total - bag.quantity_left) / bag.quantity_total >= 0.66;
  const thumbUrl = bag.image_url || bag.merchants?.banner_url;
  const rating = ratings[bag.merchant_id];
  const merchant = bag.merchants;
  // ?bag=<id> est lu au montage de la PWA (voir PwaRoot.jsx) pour ouvrir
  // directement la modale de réservation de CE panier plutôt que la liste
  // générale — sans ça, scanner le QR n'ouvrait que /app/ et laissait
  // l'utilisateur retrouver l'offre lui-même.
  const pwaUrl = `${window.location.origin}/app/?bag=${bag.id}`;

  return (
    <div>
      <div className="header-block" style={{ paddingBottom: 24 }}>
        <nav className="nav">
          <div className="nav-left" />
          <Link to="/" className="nav-logo">
            <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="LastBite" />
          </Link>
          <div className="nav-right" />
        </nav>
      </div>

      <div className="content bag-detail">
        <div className="bag-detail-breadcrumb">
          <Link to="/">{t("bagDetail.breadcrumbHome")}</Link>
          <span>/</span>
          <Link to="/">{t("bagDetail.breadcrumbSearch")}</Link>
          <span>/</span>
          <span>{merchant?.business_name}</span>
        </div>

        <div className="bag-detail-grid">
          <div className="bag-detail-main">
            <div
              className={`bag-detail-hero ${soldOut ? "is-sold-out" : ""}`}
              style={thumbUrl ? { backgroundImage: `url('${thumbUrl}')` } : undefined}
            >
              {!thumbUrl && "🥡"}
              <div
                className={`pill-base badge-availability ${soldOut ? "badge-sold-out" : ""} ${sellingFast ? "badge-selling-fast" : ""}`}
              >
                {soldOut
                  ? "Épuisé"
                  : sellingFast
                    ? "Part vite"
                    : t("bagDetail.available").replace("{n}", bag.quantity_left)}
              </div>
              {rating && <div className="pill-base badge-rating">★ {rating.avg.toFixed(1)}</div>}
            </div>

            <div className="bag-detail-title-row">
              <span className="bag-detail-merchant">{merchant?.business_name}</span>
              <h1 className="bag-detail-title">{bag.title}</h1>
              <div className="bag-detail-price-row">
                {bag.original_price_cents > bag.price_cents && (
                  <span className="price-original">{(bag.original_price_cents / 100).toFixed(2)} €</span>
                )}
                <span className="price">{(bag.price_cents / 100).toFixed(2)} €</span>
              </div>
            </div>

            <div className="panel bag-detail-pickup">
              <div className="bag-detail-pickup-row">
                <span className={`pill-base ${isToday(bag.pickup_start) ? "badge-selling-fast" : ""}`}>
                  {isToday(bag.pickup_start) ? "Aujourd'hui" : isTomorrow(bag.pickup_start) ? "Demain" : "Retrait"}
                </span>
                <span className="bag-detail-pickup-time">{formatPickupWindow(bag.pickup_start, bag.pickup_end)}</span>
              </div>
              {merchant && (
                <p className="bag-detail-address">
                  📍 {merchant.address}, {merchant.postal_code} {merchant.city}
                </p>
              )}
              {rating && (
                <p className="bag-detail-rating">
                  ★ {rating.avg.toFixed(1)} ({rating.count})
                </p>
              )}
            </div>

            <div className="panel">
              <h2>{t("bagDetail.whatYouGet")}</h2>
              <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>
                {bag.description || bag.category || t("bagDetail.popular")}
              </p>
            </div>

            <div className="panel">
              <h2>{t("bagDetail.whatToKnow")}</h2>
              <p className="page-sub" style={{ marginBottom: 0, color: "var(--ink-dim)" }}>{t("bagDetail.whatToKnowText")}</p>
            </div>
          </div>

          <div className="bag-detail-side">
            <div className="panel bag-detail-howitworks">
              <h2>{t("bagDetail.howItWorks")}</h2>
              <div className="bag-detail-step">
                <span className="bag-detail-step-num">1</span>
                <div>
                  <strong>{t("bagDetail.step1Title")}</strong>
                  <p className="page-sub" style={{ margin: "2px 0 0", color: "var(--ink-dim)" }}>
                    {t("bagDetail.step1Text")}
                  </p>
                </div>
              </div>
            </div>

            <div className="panel bag-detail-qr-panel">
              <h2>{t("bagDetail.reserveOnMobile")}</h2>
              <div className="bag-detail-qr-box">
                <QRCodeSVG value={pwaUrl} size={160} fgColor="#16232c" bgColor="#ffffff" />
              </div>
              <p className="bag-detail-qr-caption">{t("bagDetail.scanToReserve")}</p>
              <p className="page-sub" style={{ fontSize: 12, textAlign: "center" }}>
                {t("bagDetail.orOpenLink")}
                <br />
                <a href={pwaUrl}>{pwaUrl}</a>
              </p>
              <div className="bag-detail-store-badges">
                <span className="store-badge-disabled">App Store — Bientôt disponible</span>
                <span className="store-badge-disabled">Google Play — Bientôt disponible</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="header-block site-footer">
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
        </nav>
        <p className="footer-copy">© {new Date().getFullYear()} LastBite. By RELIEF.LU. Tous droits réservés.</p>
      </footer>

      <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
      <CookieConsent />
    </div>
  );
}
