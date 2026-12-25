import { useEffect, useState } from "react";
import { useAppCore } from "@shared/useAppCore.js";
import { consumePendingView } from "@shared/lib/auth";
import MerchantAuth from "./components/MerchantAuth.jsx";
import AdminView from "./components/AdminView.jsx";
import CookieConsent from "./components/CookieConsent.jsx";
import WebApp from "./components/WebApp.jsx";

// Racine du site web classique (apps/web, servie à la racine lastbite.eu) —
// étape 4 de la migration apps/web/apps/pwa/packages/shared (voir
// LASTBITE.md). Ne possède que l'état propre au site web (vitrine +
// espace commerçant/admin) ; tout le reste (paniers, compte, réservation,
// favoris...) vient de useAppCore(), partagé avec apps/pwa.
export default function WebRoot() {
  const core = useAppCore();
  const { user, isAdmin, loadBags } = core;

  // Restaure la vue "merchant" après un retour de lien magique (voir
  // sendMagicLink/consumePendingView, lib/auth.js) — sans ça, cliquer le
  // lien reçu par email ramène toujours sur la vue client par défaut.
  const [view, setView] = useState(() => consumePendingView() || "public"); // "public" | "merchant"
  // "register" | "login" — ne change que le texte affiché par MerchantAuth,
  // voir son commentaire : même mécanisme des deux côtés (lien magique).
  const [merchantIntent, setMerchantIntent] = useState("login");
  const [catalogView, setCatalogView] = useState("list"); // "list" | "map"

  // Retour d'onboarding Stripe Connect (voir create-connect-account,
  // refresh_url/return_url) — sans ça, le commerçant revenait sur
  // l'accueil public après avoir connecté Stripe au lieu de retrouver son
  // tableau de bord (le "?view=merchant" de l'URL n'était lu nulle part).
  // Web/commerçant uniquement : jamais atteint depuis le PWA client.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "merchant") {
      window.history.replaceState(null, "", window.location.pathname);
      setMerchantIntent("login");
      setView("merchant");
    }
  }, []);

  if (view === "merchant" || view === "admin") {
    return (
      <div>
        <div className="header-block" style={{ paddingBottom: 24 }}>
          <nav className="nav">
            <div className="nav-left">
              <button
                type="button"
                className="nav-link"
                onClick={() => {
                  loadBags();
                  setView("public");
                }}
              >
                ← Retour
              </button>
            </div>
            <a href="#" className="nav-logo" onClick={(e) => e.preventDefault()}>
              <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="LastBite" />
            </a>
            <div className="nav-right" />
          </nav>
        </div>
        <div className="content">
          {view === "admin" ? <AdminView user={user} isAdmin={isAdmin} /> : <MerchantAuth intent={merchantIntent} />}
        </div>
        <CookieConsent />
      </div>
    );
  }

  const { bags, t } = core;
  if (bags === null) {
    return <p style={{ textAlign: "center", marginTop: 60 }}>{t("app.loading")}</p>;
  }

  const webProps = {
    ...core,
    catalogView,
    setCatalogView,
    setMerchantIntent,
    setView,
    view,
  };

  return <WebApp {...webProps} />;
}
