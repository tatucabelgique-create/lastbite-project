import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { useAppCore } from "@shared/useAppCore.js";
import { consumePendingView } from "@shared/lib/auth";
import MerchantAuth from "./components/MerchantAuth.jsx";
import AdminView from "./components/AdminView.jsx";
import CookieConsent from "./components/CookieConsent.jsx";
import WebApp from "./components/WebApp.jsx";
import BagDetailPage from "./components/BagDetailPage.jsx";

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
      // ?intent=register : lien "Inscrivez votre entreprise alimentaire"
      // depuis la PWA (AccountSettingsScreen.jsx) — ouvre directement le
      // formulaire d'inscription plutôt que l'écran de connexion, seul cas
      // où ce paramètre est utilisé aujourd'hui.
      setMerchantIntent(params.get("intent") === "register" ? "register" : "login");
      setView("merchant");
    }
  }, []);

  const { bags, t } = core;

  let mainSiteElement;
  if (view === "merchant" || view === "admin") {
    mainSiteElement = (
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
  } else if (bags === null) {
    mainSiteElement = <p style={{ textAlign: "center", marginTop: 60 }}>{t("app.loading")}</p>;
  } else {
    const webProps = {
      ...core,
      catalogView,
      setCatalogView,
      setMerchantIntent,
      setView,
      view,
    };
    mainSiteElement = <WebApp {...webProps} />;
  }

  // Seule la fiche panier a sa propre route (lien partageable, QR code —
  // voir LASTBITE.md, "page dédiée par panier") : la vitrine/l'espace
  // commerçant-admin restent pilotés par l'état `view` ci-dessus, pas par
  // des routes, donc tout le reste tombe sur "*" sans changement de
  // comportement.
  return (
    <Routes>
      <Route path="/panier/:bagId" element={<BagDetailPage core={core} />} />
      <Route path="*" element={mainSiteElement} />
    </Routes>
  );
}
