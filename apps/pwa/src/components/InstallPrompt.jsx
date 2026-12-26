import { useEffect, useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";
import { logPwaInstall } from "@shared/lib/pwaInstalls";

const IOS_INSTALL_LOGGED_KEY = "lastbite-pwa-install-logged-ios";

// Détection iOS classique (pas de meilleure API disponible) — sert
// uniquement à savoir si on doit proposer les instructions manuelles
// (Safari n'émet jamais `beforeinstallprompt`, contrairement à
// Chrome/Edge/Android).
function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;
}

function isStandaloneNow() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

// Coquille native (voir native/, Capacitor) : déjà "installée" par
// définition, rien à proposer. `window.Capacitor` n'existe que dans ce
// contexte (absent de tout navigateur classique, web ou PWA installée).
function isNativeShell() {
  return typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.() === true;
}

// Bannière d'installation — complète le lien "Téléchargez l'application"
// du site web (qui amène ici, voir WebApp.jsx) par le vrai geste
// d'installation, qui diffère selon la plateforme :
// - Android/Chrome/Edge : capte l'évènement natif `beforeinstallprompt`
//   (Chrome ne l'affiche jamais tout seul si on l'a intercepté) et
//   déclenche le vrai prompt natif sur notre propre bouton.
// - iOS/Safari : aucune installation programmatique n'existe — seules des
//   instructions manuelles (Partager → Sur l'écran d'accueil) sont
//   possibles.
// - Déjà installée (standalone) : rien à afficher.
export default function InstallPrompt() {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if (isStandaloneNow() || isNativeShell()) return;
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Statistiques d'installation PWA (dashboard admin, voir LASTBITE.md) —
  // iOS n'émet jamais `appinstalled`, seul moyen de détecter une
  // installation après coup : au montage, si déjà standalone sur iOS, on
  // logue une seule fois par appareil (flag localStorage dédié à LastBite,
  // nom différent de celui de relief.lu pour ne jamais confondre les 2 si
  // jamais installées sur le même appareil).
  useEffect(() => {
    if (isNativeShell() || !isStandaloneNow() || !isIos()) return;
    if (localStorage.getItem(IOS_INSTALL_LOGGED_KEY)) return;
    localStorage.setItem(IOS_INSTALL_LOGGED_KEY, "1");
    logPwaInstall("ios");
  }, []);

  // Android/Chrome/Edge : `appinstalled` se déclenche au moment précis de
  // l'installation, pas besoin de flag localStorage (un seul évènement par
  // installation réelle).
  useEffect(() => {
    if (isNativeShell()) return;
    const handleInstalled = () => {
      const isAndroid = /android/i.test(window.navigator.userAgent);
      logPwaInstall(isAndroid ? "android" : "other");
    };
    window.addEventListener("appinstalled", handleInstalled);
    return () => window.removeEventListener("appinstalled", handleInstalled);
  }, []);

  if (isStandaloneNow() || isNativeShell() || dismissed) return null;
  // Rien à proposer : pas de prompt natif disponible (pas encore capté, ou
  // navigateur qui ne le supporte pas) et pas iOS (où on peut au moins
  // montrer la marche à suivre manuelle) — inutile d'afficher une bannière
  // qui ne mènerait à rien, par exemple sur un desktop Firefox.
  if (!deferredPrompt && !isIos()) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === "accepted") setDismissed(true);
      return;
    }
    if (isIos()) {
      setShowIosHelp(true);
    }
  }

  return (
    <>
      <div className="install-banner">
        <span>{t("install.banner")}</span>
        <div className="install-banner-actions">
          <button type="button" className="btn small" onClick={handleInstallClick}>
            {t("install.cta")}
          </button>
          <button
            type="button"
            className="install-banner-close"
            onClick={() => setDismissed(true)}
            aria-label={t("common.clear")}
          >
            ✕
          </button>
        </div>
      </div>
      {showIosHelp && (
        <div className="overlay open" onClick={(e) => e.target === e.currentTarget && setShowIosHelp(false)}>
          <div className="modal" style={{ textAlign: "center" }}>
            <button type="button" className="close" onClick={() => setShowIosHelp(false)}>
              ✕
            </button>
            <h2>{t("install.iosTitle")}</h2>
            <p className="desc">{t("install.iosStep1")}</p>
            <p className="desc">{t("install.iosStep2")}</p>
          </div>
        </div>
      )}
    </>
  );
}
