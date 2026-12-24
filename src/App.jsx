import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@shared/lib/supabase";
import { useI18n } from "@shared/lib/i18n.jsx";
import { haversineKm, searchPlaces, locate, reverseGeocode } from "@shared/lib/geolocation";
import { consumePendingView, getCurrentUser, onAuthChange } from "@shared/lib/auth";
import { reserveBag, getReservation, releaseReservation, getCustomerReservations } from "@shared/lib/reservations";
import { createCheckoutSession } from "@shared/lib/payments";
import { useFavorites } from "@shared/lib/favorites";
import { getMerchantRatings } from "@shared/lib/reviews";
import { checkIsAdmin } from "@shared/lib/admin";
import { loadVerifiedMerchantLocations } from "@shared/lib/merchants";
import MerchantAuth from "./components/MerchantAuth.jsx";
import AdminView from "./components/AdminView.jsx";
import CookieConsent from "./components/CookieConsent.jsx";
import PwaSplash from "./components/PwaSplash.jsx";
import { getMyProfile } from "@shared/lib/customerProfile";
import { SUBCATEGORY_GROUPS } from "@shared/lib/subcategories";
import { isPushSupported, getCurrentSubscription } from "@shared/lib/push";
// PwaApp/WebApp : les 2 arbres JSX (installé PWA / site web classique) que
// App.jsx faisait auparavant directement — extraits en étape 2 de la
// migration apps/web/apps/pwa/packages/shared (voir LASTBITE.md). App.jsx
// reste seul propriétaire de tout l'état/les effets, transmis en props.
import PwaApp from "./components/PwaApp.jsx";
import WebApp from "./components/WebApp.jsx";

// Catégories pour la rangée de filtres de l'onglet Découvrir (PWA installée
// uniquement) — mappées sur les catégories déjà en base (bags.category,
// voir MerchantDashboard.jsx) plutôt qu'inventées ; "now" est un filtre
// temporel (créneau de retrait en cours), pas une vraie catégorie.
// labelKey résolu via t() au moment du rendu (pas de label en dur ici — ce
// tableau vit en dehors du composant, donc pas de contexte de langue
// disponible à cet endroit).
// Vrais emoji natifs (rendu couleur de la plateforme, comme sur les
// réseaux sociaux) — demande explicite de l'utilisateur après 2 allers-
// retours (photos rejetées, puis SVG aussi rejetés : "c'est pire qu'avant
// met de vrai emojti comme on les trouve sur les reseaux sociaux"). Chaque
// emoji porte son sélecteur de variation U+FE0F quand nécessaire pour
// garantir un rendu couleur partout (même leçon que le bug 🗺 du bouton
// Carte/Liste plus haut dans ce document).
const PWA_CATEGORIES = [
  { key: "restaurant", labelKey: "category.meals", emoji: "🥗" }, // bol équilibré, plus proche de la photo TGTG que 🍽️ (couverts)
  { key: "boulangerie", labelKey: "category.bakery", emoji: "🥐" },
  { key: "epicerie", labelKey: "category.grocery", emoji: "🥬" },
  { key: "now", labelKey: "category.now", emoji: "⏳️" }, // ️ explicite : garantit le rendu couleur (même bug que 🗺 plus haut)
];

// Détecte si l'app tourne installée sur l'écran d'accueil (PWA "standalone")
// plutôt que dans un onglet de navigateur classique — demandé explicitement
// par l'utilisateur ("attention pas le meme que le web") : l'interface façon
// app TGTG (nav basse, catégories, carrousels) ne doit remplacer QUE
// l'expérience PWA installée, jamais le site web habituel. iOS Safari
// n'expose pas `display-mode` dans matchMedia, d'où le repli sur l'ancien
// `navigator.standalone` propriétaire.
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

// Design validé via design-mockup.html (maquette calquée sur une vraie
// capture TGTG, adaptée aux couleurs LastBite) — nav + hero sombres, zone
// catalogue claire. Voir LASTBITE.md pour l'historique des itérations.
export default function App() {
  const isStandalone = useIsStandalone();
  // Onglet actif de la nav basse — PWA installée uniquement, voir plus bas.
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
  // "Trier" — remplace l'ancien <select> à 2 options par la modale façon
  // TGTG (Pertinence/Distance/Prix/Note). "relevance" ne réordonne rien de
  // plus que l'ordre déjà donné par sortedBags (distance par défaut dès
  // qu'une position est connue) — pas de vrai algorithme de pertinence
  // séparé, ce n'est pas ce qui était demandé ici.
  const [browseSort, setBrowseSort] = useState("relevance"); // "relevance" | "distance" | "price" | "rating"
  const [showSortModal, setShowSortModal] = useState(false);
  const [browseView, setBrowseView] = useState("map"); // "map" | "list"
  const { t, lang, setLang } = useI18n();
  // Restaure la vue "merchant" après un retour de lien magique (voir
  // sendMagicLink/consumePendingView, lib/auth.js) — sans ça, cliquer le
  // lien reçu par email ramène toujours sur la vue client par défaut.
  const [view, setView] = useState(() => consumePendingView() || "public"); // "public" | "merchant"
  // "register" | "login" — ne change que le texte affiché par MerchantAuth,
  // voir son commentaire : même mécanisme des deux côtés (lien magique).
  const [merchantIntent, setMerchantIntent] = useState("login");
  const [bags, setBags] = useState(null); // null = en cours de chargement
  // Durée plancher du splash PWA (PwaSplash) — sans ça, sur une connexion
  // rapide, loadBags() répond parfois en quelques centaines de ms et le
  // ballon 3D disparaît avant d'avoir pu se voir tourner (retour
  // utilisateur : "trop court le timing", "presque invisible"). Affiché au
  // moins le temps d'un tour complet (voir pwa-splash-spin, styles.css).
  const [splashMinDone, setSplashMinDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSplashMinDone(true), 1900);
    return () => clearTimeout(id);
  }, []);
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [userPos, setUserPos] = useState(null);
  // null tant que non chargé — évite d'afficher la waitlist par erreur le
  // temps d'un aller-retour réseau (voir isCovered plus bas).
  const [merchantLocations, setMerchantLocations] = useState(null);
  const [locating, setLocating] = useState(false);
  const debounceRef = useRef(null);
  const [catalogView, setCatalogView] = useState("list"); // "list" | "map"
  const [availableOnly, setAvailableOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [reserving, setReserving] = useState(null); // bag en cours de réservation
  const [reserveEmail, setReserveEmail] = useState("");
  const [reserveError, setReserveError] = useState("");
  const [reserveLoading, setReserveLoading] = useState(false);
  // Résultat au retour de Stripe Checkout (?paid=1|0&reservation=<id>, voir
  // create-checkout-session) — distinct de la réservation en cours
  // d'inscription ci-dessus, puisque la page est entièrement rechargée après
  // Stripe (redirection complète, pas une navigation interne).
  const [paymentResult, setPaymentResult] = useState(null); // { status: "paid"|"cancelled"|"pending", pickup_code? }
  const [legalModal, setLegalModal] = useState(null); // "mentions" | "confidentialite" | "cguClients" | "cguCommercants" | "cookies"
  // Compte client optionnel (Phase 11 — favoris/avis) : juste auth.uid(),
  // aucune ligne de profil propre contrairement aux commerçants.
  const [user, setUser] = useState(undefined); // undefined = pas encore vérifié, null = anonyme
  // Toujours à jour de façon synchrone (contrairement à `user` dans une
  // closure d'effet asynchrone) — sert à vérifier qu'une réponse réseau
  // arrivée en retard correspond encore à l'utilisateur actuellement
  // connecté avant de l'appliquer à l'état (voir l'effet de chargement du
  // profil/réservations plus bas).
  const userIdRef = useRef(null);
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);
  // Bandeau "Épuisé ? Recevoir une notification" de l'onglet Favoris (voir
  // plus bas) — n'a de sens que si le navigateur supporte le push ET que
  // l'utilisateur n'y est pas déjà abonné (sinon on vante une fonctionnalité
  // déjà active). undefined = pas encore vérifié.
  const [pushSubscribed, setPushSubscribed] = useState(undefined);
  const [showCustomerAuth, setShowCustomerAuth] = useState(false);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [ratings, setRatings] = useState({});
  const [myReservations, setMyReservations] = useState(null);
  const [customerProfile, setCustomerProfile] = useState(null);
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showRecommendModal, setShowRecommendModal] = useState(false);
  const [showCustomerServiceModal, setShowCustomerServiceModal] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const { favoriteIds, toggleFavorite } = useFavorites(user);
  // undefined = pas encore vérifié — is_admin() reste false pour un visiteur
  // anonyme ou un compte normal, voir db/schema-10-admin-verification.sql.
  const [isAdmin, setIsAdmin] = useState(undefined);

  // Même classe de bug que "Mes réservations" (voir plus bas) : checkIsAdmin()
  // vérifie la session active au moment de l'appel, pas un compte précis —
  // une réponse en retard après un changement de compte sur le même
  // appareil pourrait appliquer le statut admin du compte A au compte B
  // devenu courant entre-temps. Plus grave ici qu'un simple affichage, d'où
  // la même protection.
  useEffect(() => {
    setIsAdmin(undefined);
    if (!user) {
      setIsAdmin(false);
      return;
    }
    const requestedUserId = user.id;
    checkIsAdmin().then((result) => {
      if (requestedUserId === userIdRef.current) setIsAdmin(result);
    });
  }, [user]);

  useEffect(() => {
    getCurrentUser().then(setUser);
    return onAuthChange(setUser);
  }, []);

  useEffect(() => {
    getMerchantRatings().then(setRatings);
  }, []);

  // Onglet Profil — un client connecté n'avait aucun moyen de revoir ses
  // réservations passées (code de retrait compris) une fois sorti de l'écran
  // de confirmation post-paiement. Chargé seulement à l'ouverture de l'onglet
  // Profil (même paresse que l'abonnement push juste en dessous), pas au
  // premier rendu de l'app.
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

  // Pas de filtre quantity_left>0 ici — un sachet épuisé doit rester visible
  // (grisé, "Pas de paniers") pour que le filtre "disponibles uniquement"
  // ait un effet réel, comme sur le vrai TGTG. Fonction nommée (pas juste
  // dans le useEffect) pour pouvoir la rappeler au retour de l'espace
  // commerçant — sans ça, un sachet publié pendant la session n'apparaissait
  // jamais dans la vue publique tant que la page n'était pas rechargée.
  function loadBags() {
    supabase
      .from("bags")
      .select(
        "id, merchant_id, title, description, category, subcategory, price_cents, original_price_cents, quantity_left, quantity_total, pickup_start, pickup_end, image_url, is_vegetarian, is_vegan, merchants(business_name, address, postal_code, city, country, lat, lng, logo_url, banner_url)"
      )
      .in("status", ["active", "sold_out"])
      .then(({ data }) => setBags(data || []));
  }

  useEffect(() => {
    loadBags();
    loadVerifiedMerchantLocations()
      .then(setMerchantLocations)
      .catch(() => setMerchantLocations([]));

    // Retour de Stripe Checkout — voir create-checkout-session (success_url/
    // cancel_url). "paid=1" ne veut pas dire payé avec certitude (le client
    // peut être revenu avant la confirmation), d'où la vérification de
    // payment_status en base plutôt que de se fier au seul paramètre d'URL.
    const params = new URLSearchParams(window.location.search);
    // Retour d'onboarding Stripe Connect (voir create-connect-account,
    // refresh_url/return_url) — sans ça, le commerçant revenait sur
    // l'accueil public après avoir connecté Stripe au lieu de retrouver son
    // tableau de bord (le "?view=merchant" de l'URL n'était lu nulle part).
    if (params.get("view") === "merchant") {
      window.history.replaceState(null, "", window.location.pathname);
      setMerchantIntent("login");
      setView("merchant");
    }
    const reservationId = params.get("reservation");
    const paid = params.get("paid");
    if (reservationId) {
      window.history.replaceState(null, "", window.location.pathname);
      if (paid === "0") {
        releaseReservation(reservationId).catch(() => {});
        setPaymentResult({ status: "cancelled" });
      } else {
        getReservation(reservationId)
          .then((r) => {
            setPaymentResult(
              r.payment_status === "paid"
                ? { status: "paid", pickup_code: r.pickup_code, reservationId, merchantId: r.merchant_id }
                : { status: "pending" }
            );
          })
          .catch(() => setPaymentResult({ status: "error" }));
      }
    }
  }, []);

  function handleSearchChange(value) {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      setUserPos(null);
      return;
    }
    // Attend 300ms après la dernière frappe avant d'appeler Photon — évite
    // un appel réseau à chaque caractère tapé.
    debounceRef.current = setTimeout(async () => {
      const results = await searchPlaces(value);
      setSuggestions(results);
      setShowSuggestions(true);
    }, 300);
  }

  function selectSuggestion(place) {
    setSearch(place.label);
    setUserPos(place);
    setSuggestions([]);
    setShowSuggestions(false);
  }

  async function handleLocate() {
    setLocating(true);
    try {
      const pos = await locate();
      setUserPos(pos);
      const label = await reverseGeocode(pos.lat, pos.lng);
      setSearch(label || "Position actuelle");
    } catch {
      // Refusé ou non supporté — l'utilisateur garde simplement la recherche
      // texte, pas besoin d'un message d'erreur pour une fonctionnalité
      // optionnelle.
    } finally {
      setLocating(false);
    }
  }

  function openReserve(bag) {
    setReserving(bag);
    // Pré-rempli avec l'email du compte si le client est connecté — pas
    // besoin de le retaper, contrairement à une réservation anonyme.
    setReserveEmail(user?.email || "");
    setReserveError("");
  }

  async function handleReserve(e) {
    e.preventDefault();
    setReserveLoading(true);
    setReserveError("");
    // Suit la réservation dès que reserveBag a réussi — si createCheckoutSession
    // échoue ensuite (panne réseau, Edge Function en erreur...), aucune session
    // Stripe n'a été créée : le webhook checkout.session.expired ne se
    // déclenchera donc jamais pour libérer le stock. Sans ce filet, le stock
    // restait décrémenté pour toujours.
    let reservationId;
    try {
      // reserveBag décrémente déjà le stock (payment_status='pending') — si
      // la redirection Stripe échoue ou si le client annule, releaseReservation
      // (déclenché au retour sur ?paid=0, voir le useEffect plus haut) remet
      // le sachet en stock.
      const result = await reserveBag(reserving.id, reserveEmail.trim(), 1, user?.id);
      reservationId = result.reservation_id;
      const url = await createCheckoutSession(reservationId);
      window.location.href = url;
    } catch (err) {
      if (reservationId) releaseReservation(reservationId).catch(() => {});
      setReserveError(err.message || "Une erreur est survenue.");
      setReserveLoading(false);
    }
  }

  const sortedBags = useMemo(() => {
    if (!bags) return [];
    const now = Date.now();
    const withDistance = bags.map((b) => ({
      ...b,
      // Un panier dont le créneau de retrait est déjà passé doit être traité
      // comme indisponible au même titre qu'un panier épuisé, même s'il
      // reste du stock et que son status est encore "active" — sinon il
      // s'affichait "1 disponible" avec un bouton "Réserver" actif alors que
      // le compte à rebours affichait déjà "Clôturé" juste à côté (retour
      // utilisateur : "la logique metier n'y est pas"). Même règle
      // appliquée côté base dans reserve_bag() (schema-15), qui est le
      // vrai garde-fou — ce calcul client n'est là que pour l'affichage.
      soldOut: b.status === "sold_out" || b.quantity_left <= 0 || new Date(b.pickup_end).getTime() <= now,
      distanceKm:
        userPos && b.merchants?.lat != null
          ? haversineKm(userPos.lat, userPos.lng, b.merchants.lat, b.merchants.lng)
          : null,
    }));
    let filtered = availableOnly ? withDistance.filter((b) => !b.soldOut) : withDistance;
    if (favoritesOnly) filtered = filtered.filter((b) => favoriteIds.has(b.merchant_id));
    if (!userPos) return filtered;
    return [...filtered].sort((a, b) => {
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  }, [bags, userPos, availableOnly, favoritesOnly, favoriteIds]);

  // "Couverture" d'un lieu = au moins un commerçant vérifié à moins
  // d'~25 km (pas "au moins un panier en ce moment", qui exclurait à tort
  // une ville pourtant bien couverte mais temporairement sans sachet
  // publié) — sert à distinguer "pas encore dans ma ville" (waitlist,
  // voir WaitlistBanner) d'un simple creux d'offre. Tant que les
  // positions ne sont pas encore chargées (merchantLocations === null) ou
  // qu'aucun lieu n'est sélectionné, on considère "couvert" par défaut :
  // jamais de waitlist affichée à tort avant d'avoir la vraie réponse.
  const WAITLIST_RADIUS_KM = 25;
  const isCovered =
    !userPos ||
    merchantLocations === null ||
    merchantLocations.some((m) => haversineKm(userPos.lat, userPos.lng, m.lat, m.lng) <= WAITLIST_RADIUS_KM);

  // Dérivés pour l'onglet Découvrir de la PWA installée — calculés à part de
  // sortedBags (qui reste piloté par les pills favoritesOnly/availableOnly de
  // l'interface web) pour ne pas coupler les deux interfaces entre elles.
  // Les chips de catégorie (Découvrir + filtre Parcourir) ne doivent
  // s'afficher que si au moins un commerçant a effectivement publié dans
  // cette catégorie (ou, pour "now", si un panier est récupérable à cet
  // instant précis) — demande explicite de l'utilisateur, évite un filtre
  // qui mène toujours à "aucun résultat".
  const availablePwaCategories = useMemo(() => {
    const now = Date.now();
    // !b.soldOut : un sachet épuisé ne doit pas suffire à faire apparaître
    // sa catégorie — "n'apparait que la categorie bien existante avec
    // paniers actifs" (retour utilisateur). soldOut est déjà calculé plus
    // haut dans sortedBags (status === "sold_out" || quantity_left <= 0).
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

  // Modale "Catégorie" du filtre Parcourir — groupes + pastilles façon TGTG
  // (capture d'écran fournie par l'utilisateur). Même règle que pour les
  // catégories principales de l'onglet Découvrir : un groupe ou une
  // sous-catégorie ne doit apparaître que si un panier actif existe
  // réellement dedans, jamais la taxonomie complète ("n'apparait que la
  // categorie bien existante avec paniers actifs", retour utilisateur).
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

  // Onglet Parcourir — filtres Catégorie/À récupérer maintenant combinables
  // (ET), puis tri Distance ou Ferme bientôt (même logique que
  // topsAProximite/aSauverBientot de l'onglet Découvrir, juste appliquée en
  // combinaison plutôt qu'en 2 sections séparées).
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
      // seulement s'il commence dedans — un panier retirable de 18h à 20h
      // doit remonter pour un filtre "17h-19h".
      list = list.filter((b) => new Date(b.pickup_start) < rangeEnd && new Date(b.pickup_end) > rangeStart);
    }
    if (browseNowOnly) {
      const now = Date.now();
      list = list.filter((b) => new Date(b.pickup_start).getTime() <= now && now <= new Date(b.pickup_end).getTime());
    }
    if (browseDiet.length > 0) {
      // OR, pas ET : cocher Végétarien + Vegan doit élargir les résultats
      // (tout sachet qui correspond à au moins un des tags cochés), pas les
      // restreindre à "les deux à la fois".
      list = list.filter((b) => (browseDiet.includes("vegetarian") && b.is_vegetarian) || (browseDiet.includes("vegan") && b.is_vegan));
    }
    if (browseSort === "distance") {
      list = [...list].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else if (browseSort === "price") {
      list = [...list].sort((a, b) => a.price_cents - b.price_cents);
    } else if (browseSort === "rating") {
      list = [...list].sort((a, b) => (ratings[b.merchant_id]?.avg ?? -1) - (ratings[a.merchant_id]?.avg ?? -1));
    }
    // "relevance" (Pertinence) : pas de tri supplémentaire, on garde l'ordre
    // déjà donné par sortedBags.
    return list;
  }, [sortedBags, browseSubcategory, browsePickupDay, browsePickupFrom, browsePickupTo, browseNowOnly, browseDiet, browseSort, ratings]);

  // Onglet Profil — compteurs façon TGTG ("X commandes, Y commerces, Z €
  // économisés"), calculés uniquement sur les réservations réellement payées
  // (une réservation en attente/échouée n'a ni vraiment eu lieu ni fait
  // économiser quoi que ce soit). L'économie réelle suppose un
  // original_price_cents renseigné par le commerçant — si absent pour un
  // sachet donné, sa contribution est simplement nulle plutôt que devinée.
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

  if (bags === null || (isStandalone && !splashMinDone)) {
    // Écran de chargement spécifique PWA — façon splash screen natif, avec
    // l'icône LB qui tourne sur elle-même. Jamais sur le web classique
    // (même règle que tout le reste du chantier PWA, "pas le meme que le
    // web") : là, texte simple comme avant, affiché sans durée plancher
    // (pas d'animation à laisser le temps de se voir).
    if (isStandalone) {
      return <PwaSplash />;
    }
    return <p style={{ textAlign: "center", marginTop: 60 }}>{t("app.loading")}</p>;
  }

  // ---------- Interface PWA installée (standalone) — façon app TGTG ----------
  // Ne remplace QUE l'expérience installée sur l'écran d'accueil ; le site web
  // classique (ci-dessous, inchangé) reste exactement le même qu'avant.

  const pwaProps = {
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
    setShowCategoryModal,
    setShowCustomerAuth,
    setShowCustomerServiceModal,
    setShowDietModal,
    setShowLocationPicker,
    setShowNotificationSettings,
    setShowPickupTimeModal,
    setShowRecommendModal,
    setShowReservationsModal,
    setShowSortModal,
    setView,
    showAccountModal,
    showCategoryModal,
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
  };
  if (isStandalone) {
    return <PwaApp {...pwaProps} />;
  }


  const webProps = {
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
  };
  return <WebApp {...webProps} />;
}
