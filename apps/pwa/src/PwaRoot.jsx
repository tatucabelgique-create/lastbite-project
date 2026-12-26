import { useEffect, useMemo, useState } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { useAppCore } from "@shared/useAppCore.js";
import { getCustomerReservations } from "@shared/lib/reservations";
import { getMyProfile } from "@shared/lib/customerProfile";
import { isPushSupported, getCurrentSubscription } from "@shared/lib/push";
import { captureReferralParam } from "@shared/lib/referral";
import { SUBCATEGORY_GROUPS } from "@shared/lib/subcategories";
import PwaApp from "./components/PwaApp.jsx";
import PwaSplash from "./components/PwaSplash.jsx";

// Catégories pour la rangée de filtres de l'onglet Découvrir (PWA installée
// uniquement) — mappées sur les catégories déjà en base (bags.category,
// voir MerchantDashboard.jsx) plutôt qu'inventées ; "now" est un filtre
// temporel (créneau de retrait en cours), pas une vraie catégorie.
// Vrais emoji natifs (rendu couleur de la plateforme, comme sur les
// réseaux sociaux). Chaque emoji porte son sélecteur de variation U+FE0F
// quand nécessaire pour garantir un rendu couleur partout.
const PWA_CATEGORIES = [
  { key: "restaurant", labelKey: "category.meals", emoji: "🥗" },
  { key: "boulangerie", labelKey: "category.bakery", emoji: "🥐" },
  { key: "epicerie", labelKey: "category.grocery", emoji: "🥬" },
  { key: "now", labelKey: "category.now", emoji: "⏳️" },
];

// Détecte si l'app tourne installée sur l'écran d'accueil (PWA "standalone")
// plutôt que dans un onglet de navigateur classique — sert ici uniquement à
// ajuster l'affichage à l'intérieur de PwaApp (padding, splash) : depuis la
// scission apps/web/apps/pwa (étape 4, voir LASTBITE.md), cette app est de
// toute façon toujours l'expérience PWA, que l'utilisateur l'ait installée
// ou qu'il navigue directement sur /app/ dans un onglet classique. iOS
// Safari n'expose pas `display-mode` dans matchMedia, d'où le repli sur
// l'ancien `navigator.standalone` propriétaire.
function useIsStandalone() {
  const getIsStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const [standalone, setStandalone] = useState(getIsStandalone);
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const handler = () => setStandalone(getIsStandalone());
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return standalone;
}

// Racine de l'app cliente installable (apps/pwa, servie sous /app/) — étape
// 4 de la migration apps/web/apps/pwa/packages/shared (voir LASTBITE.md).
// Ne possède que l'état propre à l'expérience PWA ; tout le reste (paniers,
// compte, réservation, favoris...) vient de useAppCore(), partagé avec
// apps/web.
export default function PwaRoot() {
  const core = useAppCore();
  const isStandalone = useIsStandalone();

  // Onglet actif de la nav basse.
  const [publicTab, setPublicTab] = useState("decouvrir"); // "decouvrir" | "parcourir" | "favoris" | "profil" | "aide"
  const [activeCategory, setActiveCategory] = useState(null); // clé de PWA_CATEGORIES, ou null = tout
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  // Onglet Parcourir (Carte + Liste combinées) — filtres indépendants de
  // ceux de Découvrir : ici Catégorie et "À récupérer maintenant" sont 2
  // contrôles séparés qui se combinent (ET), pas un choix exclusif comme
  // activeCategory ci-dessus — fidèle à la capture TGTG fournie.
  const [browseSubcategory, setBrowseSubcategory] = useState(""); // "" = toutes
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  // Filtre "Heure de collecte" (même capture TGTG) : null = inactif, sinon
  // "today"/"tomorrow" + un créneau horaire (from/to en heure pleine,
  // 0-23). to <= from est traité comme "jusqu'à minuit" plutôt qu'un
  // retour en arrière dans le temps — voir browseBags plus bas.
  const [browsePickupDay, setBrowsePickupDay] = useState(null);
  const [browsePickupFrom, setBrowsePickupFrom] = useState(0);
  const [browsePickupTo, setBrowsePickupTo] = useState(0);
  const [showPickupTimeModal, setShowPickupTimeModal] = useState(false);
  // Filtre "Régime" — multi-sélection (un sachet peut être végétarien ET
  // vegan), on garde donc un tableau de tags plutôt qu'un choix unique.
  const [browseDiet, setBrowseDiet] = useState([]); // sous-ensemble de ["vegetarian", "vegan"]
  const [showDietModal, setShowDietModal] = useState(false);
  const [browseNowOnly, setBrowseNowOnly] = useState(false);
  // "Trier" — modale façon TGTG (Pertinence/Distance/Prix/Note). "relevance"
  // ne réordonne rien de plus que l'ordre déjà donné par sortedBags.
  const [browseSort, setBrowseSort] = useState("relevance"); // "relevance" | "distance" | "price" | "rating"
  const [showSortModal, setShowSortModal] = useState(false);
  const [browseView, setBrowseView] = useState("map"); // "map" | "list"

  // Durée plancher du splash PWA (PwaSplash) — sans ça, sur une connexion
  // rapide, loadBags() répond parfois en quelques centaines de ms et le
  // ballon 3D disparaît avant d'avoir pu se voir tourner. Affiché au
  // moins le temps d'un tour complet (voir pwa-splash-spin, styles.css).
  const [splashMinDone, setSplashMinDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSplashMinDone(true), 1900);
    return () => clearTimeout(id);
  }, []);

  // Bandeau "Épuisé ? Recevoir une notification" de l'onglet Favoris — n'a
  // de sens que si le navigateur supporte le push ET que l'utilisateur n'y
  // est pas déjà abonné (sinon on vante une fonctionnalité déjà active).
  // undefined = pas encore vérifié.
  const [pushSubscribed, setPushSubscribed] = useState(undefined);
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  // Écran "Gestion de compte" séparé de l'accueil Profil (capture TGTG
  // fournie par l'utilisateur, 2 écrans distincts reliés par l'icône roue
  // crantée) — regroupe tous les réglages qui vivaient avant en vrac sur
  // l'écran d'accueil (voir AccountSettingsScreen.jsx).
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [showVouchers, setShowVouchers] = useState(false);
  const [showInviteFriends, setShowInviteFriends] = useState(false);
  const [showPaymentMethods, setShowPaymentMethods] = useState(false);
  // Écran "Économies réalisées" (capture TGTG fournie par l'utilisateur) —
  // ouvert depuis la stat "Économisé" de l'accueil Profil.
  const [showEconomies, setShowEconomies] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showRecommendModal, setShowRecommendModal] = useState(false);
  const [showCustomerServiceModal, setShowCustomerServiceModal] = useState(false);
  const [myReservations, setMyReservations] = useState(null);
  const [customerProfile, setCustomerProfile] = useState(null);

  const { user, userIdRef, bags, openReserve } = core;

  // Coquille native (Capacitor) : un Universal Link/App Link ouvert pendant
  // que l'app tourne déjà n'actualise PAS window.location tout seul (voir
  // native/README.md, "Universal Links / App Links") — seul un lancement à
  // froid en profite (Capacitor pré-remplit alors window.location avant que
  // React ne monte). "appUrlOpen" couvre l'autre cas : on reporte l'URL
  // reçue sur window.location via history.replaceState, puis on fait
  // varier deepLinkTick pour que les 3 effets à paramètre d'URL ci-dessous
  // (qui ne s'exécutaient jusqu'ici qu'au montage/au chargement de `bags`)
  // se redéclenchent sur ce nouveau tick.
  const [deepLinkTick, setDeepLinkTick] = useState(0);
  useEffect(() => {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    const listener = CapacitorApp.addListener("appUrlOpen", ({ url }) => {
      const { pathname, search } = new URL(url);
      window.history.replaceState(null, "", pathname + search);
      setDeepLinkTick((n) => n + 1);
    });
    return () => {
      listener.then((handle) => handle.remove());
    };
  }, []);

  // Capture ?ref=<id du parrain> (lien partagé depuis l'écran "Inviter des
  // amis") dans localStorage — voir lib/referral.js, claimReferral() dans
  // useAppCore.js s'en sert dès la connexion. Indépendant de `bags` (pas
  // besoin d'attendre le chargement, juste stocker la valeur) contrairement
  // à l'effet ?bag= ci-dessous.
  useEffect(() => {
    captureReferralParam();
  }, [deepLinkTick]);

  // Retour du Stripe Checkout "setup" (ajout de carte, voir
  // manage-payment-methods/index.ts et PaymentMethodsScreen.jsx) — rouvre
  // directement "Gestion de compte" sur l'écran Cartes de paiement plutôt
  // que de laisser l'utilisateur revenir sur l'accueil Profil et devoir
  // re-naviguer. "=0" (annulé) rouvre quand même l'écran — la liste
  // affichera simplement toujours les mêmes cartes qu'avant.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("paymentMethodsSetup")) {
      window.history.replaceState(null, "", window.location.pathname);
      setPublicTab("profil");
      setShowAccountSettings(true);
      setShowPaymentMethods(true);
    }
  }, [deepLinkTick]);

  // Lien profond du QR code de la fiche panier dédiée (voir
  // apps/web/src/components/BagDetailPage.jsx, "/app/?bag=<id>") : ouvre
  // directement la modale de réservation du panier scanné, au lieu de
  // laisser l'utilisateur le rechercher lui-même dans l'app. Même motif
  // que les effets ?view=merchant/?reservation= existants (WebRoot.jsx/
  // useAppCore.js) — on attend que `bags` soit chargé (pas juste au
  // montage) puisque reserveBag* a besoin du bag complet, pas seulement de
  // son id, et on retire le paramètre d'URL dès ce premier passage pour ne
  // jamais rouvrir la modale si `bags` se recharge ensuite (realtime,
  // retour au premier plan...).
  useEffect(() => {
    if (!bags) return;
    const params = new URLSearchParams(window.location.search);
    const bagId = params.get("bag");
    if (!bagId) return;
    window.history.replaceState(null, "", window.location.pathname);
    const bag = bags.find((b) => String(b.id) === bagId);
    if (bag) openReserve(bag);
  }, [bags, deepLinkTick]);

  // Onglet Profil — un client connecté n'avait aucun moyen de revoir ses
  // réservations passées (code de retrait compris) une fois sorti de l'écran
  // de confirmation post-paiement. Chargé seulement à l'ouverture de l'onglet
  // Profil, pas au premier rendu de l'app.
  //
  // Bug trouvé en conditions réelles (même téléphone/PWA, déconnexion puis
  // reconnexion avec un autre compte) : "Mes réservations" du compte A
  // restait affiché pendant que le compte B se chargeait, le temps que la
  // requête réseau revienne — rien ne vidait l'ancien état pendant l'attente.
  // Pire, si la réponse du compte A revenait APRÈS que B soit déjà connecté
  // (requêtes qui se doublent dans le désordre), elle écrasait les données
  // de B avec celles de A. Les deux failles sont corrigées ici : on vide
  // immédiatement dès qu'on détecte un changement de compte (pas d'attente),
  // et on ignore toute réponse qui n'est plus pour l'utilisateur courant au
  // moment où elle arrive.
  useEffect(() => {
    setMyReservations(null);
    setCustomerProfile(null);
    if (publicTab !== "profil" || !user) return;
    const requestedUserId = user.id;
    getCustomerReservations(requestedUserId)
      .then((data) => {
        if (requestedUserId === userIdRef.current) setMyReservations(data);
      })
      .catch(() => {
        if (requestedUserId === userIdRef.current) setMyReservations([]);
      });
    getMyProfile()
      .then((data) => {
        if (requestedUserId === userIdRef.current) setCustomerProfile(data);
      })
      .catch(() => {
        if (requestedUserId === userIdRef.current) setCustomerProfile(null);
      });
  }, [publicTab, user]);

  useEffect(() => {
    if (publicTab !== "favoris" || !user || !isPushSupported()) return;
    getCurrentSubscription().then((sub) => setPushSubscribed(!!sub));
  }, [publicTab, user]);

  const { sortedBags, favoriteIds } = core;

  // Dérivés pour l'onglet Découvrir — calculés à part de sortedBags (qui
  // reste piloté par les pills favoritesOnly/availableOnly de l'interface
  // web) pour ne pas coupler les deux interfaces entre elles. Les chips de
  // catégorie (Découvrir + filtre Parcourir) ne doivent s'afficher que si
  // au moins un commerçant a effectivement publié dans cette catégorie (ou,
  // pour "now", si un panier est récupérable à cet instant précis).
  const availablePwaCategories = useMemo(() => {
    const now = Date.now();
    const hasNow = sortedBags.some(
      (b) => !b.soldOut && new Date(b.pickup_start).getTime() <= now && now <= new Date(b.pickup_end).getTime()
    );
    return PWA_CATEGORIES.filter((c) =>
      c.key === "now" ? hasNow : sortedBags.some((b) => !b.soldOut && b.category === c.key)
    );
  }, [sortedBags]);

  const pwaBags = useMemo(() => {
    if (!activeCategory) return sortedBags;
    if (activeCategory === "now") {
      const now = Date.now();
      return sortedBags.filter((b) => new Date(b.pickup_start).getTime() <= now && now <= new Date(b.pickup_end).getTime());
    }
    return sortedBags.filter((b) => b.category === activeCategory);
  }, [sortedBags, activeCategory]);

  const topsAProximite = useMemo(() => pwaBags.slice(0, 10), [pwaBags]);

  const aSauverBientot = useMemo(
    () =>
      [...pwaBags]
        .filter((b) => !b.soldOut)
        .sort((a, b) => new Date(a.pickup_end) - new Date(b.pickup_end))
        .slice(0, 10),
    [pwaBags]
  );

  const favoriteBags = useMemo(() => sortedBags.filter((b) => favoriteIds.has(b.merchant_id)), [sortedBags, favoriteIds]);

  // Modale "Catégorie" du filtre Parcourir — groupes + pastilles façon TGTG.
  // Un groupe ou une sous-catégorie ne doit apparaître que si un panier
  // actif existe réellement dedans, jamais la taxonomie complète.
  const availableSubcategoryGroups = useMemo(() => {
    return SUBCATEGORY_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => sortedBags.some((b) => !b.soldOut && b.subcategory === item.key)),
    })).filter((group) => group.items.length > 0);
  }, [sortedBags]);

  const selectedSubcategoryLabel = useMemo(() => {
    if (!browseSubcategory) return null;
    for (const group of SUBCATEGORY_GROUPS) {
      const item = group.items.find((i) => i.key === browseSubcategory);
      if (item) return item;
    }
    return null;
  }, [browseSubcategory]);

  const { ratings } = core;

  // Onglet Parcourir — filtres Catégorie/À récupérer maintenant combinables
  // (ET), puis tri Distance ou Ferme bientôt.
  const browseBags = useMemo(() => {
    let list = sortedBags;
    if (browseSubcategory) list = list.filter((b) => b.subcategory === browseSubcategory);
    if (browsePickupDay) {
      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      if (browsePickupDay === "tomorrow") dayStart.setDate(dayStart.getDate() + 1);
      const rangeStart = new Date(dayStart);
      rangeStart.setHours(browsePickupFrom);
      const rangeEnd = new Date(dayStart);
      rangeEnd.setHours(browsePickupTo > browsePickupFrom ? browsePickupTo : 24);
      // Un panier "matche" s'il reste au moins une heure de retrait en
      // commun avec le créneau choisi (chevauchement d'intervalles), pas
      // seulement s'il commence dedans.
      list = list.filter((b) => new Date(b.pickup_start) < rangeEnd && new Date(b.pickup_end) > rangeStart);
    }
    if (browseNowOnly) {
      const now = Date.now();
      list = list.filter((b) => new Date(b.pickup_start).getTime() <= now && now <= new Date(b.pickup_end).getTime());
    }
    if (browseDiet.length > 0) {
      // OR, pas ET : cocher Végétarien + Vegan doit élargir les résultats.
      list = list.filter((b) => (browseDiet.includes("vegetarian") && b.is_vegetarian) || (browseDiet.includes("vegan") && b.is_vegan));
    }
    if (browseSort === "distance") {
      list = [...list].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else if (browseSort === "price") {
      list = [...list].sort((a, b) => a.price_cents - b.price_cents);
    } else if (browseSort === "rating") {
      list = [...list].sort((a, b) => (ratings[b.merchant_id]?.avg ?? -1) - (ratings[a.merchant_id]?.avg ?? -1));
    }
    return list;
  }, [sortedBags, browseSubcategory, browsePickupDay, browsePickupFrom, browsePickupTo, browseNowOnly, browseDiet, browseSort, ratings]);

  // Onglet Profil — compteurs façon TGTG ("X commandes, Y commerces, Z €
  // économisés"), calculés uniquement sur les réservations réellement payées.
  const reservationStats = useMemo(() => {
    if (!myReservations) return null;
    const paid = myReservations.filter((r) => r.payment_status === "paid");
    const merchantIds = new Set(paid.map((r) => r.bags?.merchant_id).filter(Boolean));
    const savedCents = paid.reduce((sum, r) => {
      const original = r.bags?.original_price_cents;
      const price = r.bags?.price_cents;
      if (original == null || price == null) return sum;
      return sum + Math.max(0, original - price) * r.quantity;
    }, 0);
    return { orderCount: paid.length, merchantCount: merchantIds.size, savedCents };
  }, [myReservations]);

  const { isAdmin, isCovered } = core;

  if (bags === null || (isStandalone && !splashMinDone)) {
    return <PwaSplash />;
  }

  const pwaProps = {
    ...core,
    aSauverBientot,
    activeCategory,
    availablePwaCategories,
    availableSubcategoryGroups,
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
    isAdmin,
    isCovered,
    isStandalone,
    myReservations,
    publicTab,
    pushSubscribed,
    pwaBags,
    reservationStats,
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
    setMyReservations,
    setPublicTab,
    setShowAccountModal,
    setShowAccountSettings,
    setShowCategoryModal,
    setShowEconomies,
    setShowInviteFriends,
    setShowPaymentMethods,
    setShowVouchers,
    setShowCustomerServiceModal,
    setShowDietModal,
    setShowLocationPicker,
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
    showCustomerServiceModal,
    showDietModal,
    showLocationPicker,
    showPickupTimeModal,
    showRecommendModal,
    showReservationsModal,
    showSortModal,
    topsAProximite,
  };

  return <PwaApp {...pwaProps} />;
}
