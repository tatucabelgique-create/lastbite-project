import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { supabase } from "@shared/lib/supabase";
import { useI18n } from "@shared/lib/i18n.jsx";
import { haversineKm, searchPlaces, locate, reverseGeocode } from "@shared/lib/geolocation";
import { consumePendingView, getCurrentUser, onAuthChange, logout } from "@shared/lib/auth";
import { reserveBag, getReservation, releaseReservation, getCustomerReservations } from "@shared/lib/reservations";
import { createCheckoutSession } from "@shared/lib/payments";
import { useFavorites } from "@shared/lib/favorites";
import { getMerchantRatings } from "@shared/lib/reviews";
import { checkIsAdmin } from "@shared/lib/admin";
import { loadVerifiedMerchantLocations } from "@shared/lib/merchants";
import WaitlistBanner from "./components/WaitlistBanner.jsx";
import MerchantAuth from "./components/MerchantAuth.jsx";
import LegalModal from "./components/LegalModal.jsx";
import BagCard from "./components/BagCard.jsx";
// Chargé à la demande (onglet Carte seulement) : importe Leaflet (CSS + JS +
// icônes), un poids mort si bundlé dans le chunk principal chargé dès
// l'écran d'accueil (qui n'affiche jamais de carte) — même leçon déjà
// apprise côté relief.lu (audit Lighthouse).
const MapView = lazy(() => import("./components/MapView.jsx"));
import CookieConsent from "./components/CookieConsent.jsx";
import CustomerAuth from "./components/CustomerAuth.jsx";
import NotificationSettings from "./components/NotificationSettings.jsx";
import { isPushSupported, getCurrentSubscription } from "@shared/lib/push";
import ReviewForm from "./components/ReviewForm.jsx";
import AdminView from "./components/AdminView.jsx";
import BottomNav from "./components/BottomNav.jsx";
import BagCarousel from "./components/BagCarousel.jsx";
import PwaSplash from "./components/PwaSplash.jsx";
import PickupTimeModal from "./components/PickupTimeModal.jsx";
import DietModal from "./components/DietModal.jsx";
import SortModal from "./components/SortModal.jsx";
import ReservationsModal from "./components/ReservationsModal.jsx";
import AccountDetailsModal from "./components/AccountDetailsModal.jsx";
import { getMyProfile, saveMyProfileField } from "@shared/lib/customerProfile";
import RecommendBusinessModal from "./components/RecommendBusinessModal.jsx";
import CustomerServiceModal from "./components/CustomerServiceModal.jsx";
import { SUBCATEGORY_GROUPS } from "@shared/lib/subcategories";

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
  if (isStandalone) {
    return (
      <div className="pwa-shell">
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
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {publicTab === "profil" && (
            <div className="profile-tab">
              <h2 className="content-heading">{t("pwa.profileGreeting")}</h2>

              {user && reservationStats && (
                <div className="profile-stats-row">
                  <div className="profile-stat">
                    <b>{reservationStats.orderCount}</b>
                    <span>{t("pwa.statOrders")}</span>
                  </div>
                  <div className="profile-stat">
                    <b>{reservationStats.merchantCount}</b>
                    <span>{t("pwa.statMerchants")}</span>
                  </div>
                  <div className="profile-stat">
                    <b>{(reservationStats.savedCents / 100).toFixed(2)} €</b>
                    <span>{t("pwa.statSaved")}</span>
                  </div>
                </div>
              )}

              {user && (
                <div className="panel">
                  <h2 style={{ marginBottom: 10 }}>{t("pwa.myReservations")}</h2>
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
                  <button type="button" className="btn secondary block" onClick={() => setView("admin")}>
                    {t("common.admin")}
                  </button>
                </div>
              )}

              {/* Liste façon TGTG (capture fournie) : "Toutes les commandes" /
                  "Détails du compte" / "Recommander un commerce" / "Service
                  client" — chaque ligne ouvre son propre contenu plutôt que
                  de tout garder visible en permanence. */}
              <div className="panel">
                <div className="settings-list">
                  {user && (
                    <button type="button" className="settings-row" onClick={() => setShowReservationsModal(true)}>
                      <span className="settings-row-text">
                        <b>{t("pwa.myReservations")}</b>
                        <small>
                          {myReservations?.length ?? 0} {t("pwa.statOrders")}
                        </small>
                      </span>
                      <span className="settings-row-chevron">›</span>
                    </button>
                  )}
                  {user && (
                    <button type="button" className="settings-row" onClick={() => setShowAccountModal(true)}>
                      <span className="settings-row-text">
                        <b>{t("pwa.accountDetails")}</b>
                      </span>
                      <span className="settings-row-chevron">›</span>
                    </button>
                  )}
                  {user && (
                    <button type="button" className="settings-row" onClick={() => setShowNotificationSettings(true)}>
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
                  <button type="button" className="settings-row" onClick={() => setShowRecommendModal(true)}>
                    <span className="settings-row-text">
                      <b>{t("pwa.recommendBusiness")}</b>
                    </span>
                    <span className="settings-row-chevron">›</span>
                  </button>
                  <button type="button" className="settings-row" onClick={() => setShowCustomerServiceModal(true)}>
                    <span className="settings-row-text">
                      <b>{t("pwa.customerService")}</b>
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
