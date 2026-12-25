import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { useI18n } from "./lib/i18n.jsx";
import { haversineKm, searchPlaces, locate, reverseGeocode } from "./lib/geolocation";
import { getCurrentUser, onAuthChange } from "./lib/auth";
import { reserveBag, getReservation, releaseReservation, linkMyReservations } from "./lib/reservations";
import { createCheckoutSession } from "./lib/payments";
import { useFavorites } from "./lib/favorites";
import { getMerchantRatings } from "./lib/reviews";
import { checkIsAdmin } from "./lib/admin";
import { loadVerifiedMerchantLocations } from "./lib/merchants";
import { claimReferral } from "./lib/referral";

// Étape 4 de la migration apps/web/apps/pwa/packages/shared (voir
// LASTBITE.md) : état/effets réellement communs aux 2 apps, extraits de
// l'ancien App.jsx unique. Classification (ce qui est partagé vs
// spécifique PWA vs spécifique web) déterminée mécaniquement par analyse
// de dépendances plutôt qu'à l'œil, pour ne rien oublier — voir l'audit
// dans LASTBITE.md. Chaque app (apps/pwa/src/PwaRoot.jsx,
// apps/web/src/WebRoot.jsx) appelle ce hook puis ajoute son propre état.
export function useAppCore() {
  const { t, lang, setLang } = useI18n();

  const [bags, setBags] = useState(null); // null = en cours de chargement
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [userPos, setUserPos] = useState(null);
  // null tant que non chargé — évite d'afficher la waitlist par erreur le
  // temps d'un aller-retour réseau (voir isCovered plus bas).
  const [merchantLocations, setMerchantLocations] = useState(null);
  const [locating, setLocating] = useState(false);
  const debounceRef = useRef(null);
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
  // connecté avant de l'appliquer à l'état (voir les effets de chargement
  // spécifiques à chaque app qui s'en servent).
  const userIdRef = useRef(null);
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);
  const [showCustomerAuth, setShowCustomerAuth] = useState(false);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [ratings, setRatings] = useState({});
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const { favoriteIds, toggleFavorite } = useFavorites(user);
  // undefined = pas encore vérifié — is_admin() reste false pour un visiteur
  // anonyme ou un compte normal, voir db/schema-10-admin-verification.sql.
  const [isAdmin, setIsAdmin] = useState(undefined);

  // Même classe de bug que les chargements spécifiques à chaque app :
  // checkIsAdmin() vérifie la session active au moment de l'appel, pas un
  // compte précis — une réponse en retard après un changement de compte sur
  // le même appareil pourrait appliquer le statut admin du compte A au
  // compte B devenu courant entre-temps. Plus grave ici qu'un simple
  // affichage, d'où la même protection.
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

  // Rattache rétroactivement les réservations faites anonymement (juste un
  // email, sans compte — Phase 7) au compte dès qu'il se connecte avec ce
  // même email — bug remonté le 2026-12-25 : paiement réussi, bien
  // enregistré avec le bon email, mais invisible dans "Mes réservations"
  // (filtrée par user_id, resté null pour une réservation anonyme). Voir
  // db/schema-23-link-anonymous-reservations.sql. Sans effet de bord à
  // rappeler plusieurs fois : ne touche que les lignes encore user_id=null.
  useEffect(() => {
    if (user) linkMyReservations().catch(() => {});
  }, [user]);

  // Rattache le parrainage en attente (voir db/schema-24-referral-vouchers.sql
  // et lib/referral.js, captureReferralParam() appelé côté PWA au montage) —
  // même moment que linkMyReservations ci-dessus, dès qu'un user se connecte.
  useEffect(() => {
    if (user) claimReferral(user.id).catch(() => {});
  }, [user]);

  useEffect(() => {
    getMerchantRatings().then(setRatings);
  }, []);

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

  // Chargement initial — partagé par les 2 apps.
  useEffect(() => {
    loadBags();
    loadVerifiedMerchantLocations()
      .then(setMerchantLocations)
      .catch(() => setMerchantLocations([]));

    // Recharge au retour au premier plan — même filet que relief.lu (voir
    // PublicView.jsx) : sans ça, un panier publié pendant que l'app était en
    // arrière-plan (ou ouverte depuis une notification) restait invisible
    // tant qu'on ne fermait/rouvrait pas complètement l'app ou la page.
    function onVisible() {
      if (document.visibilityState === "visible") loadBags();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Pousse les changements de paniers (nouveau panier publié, prix modifié,
  // stock qui baisse, panier annulé/épuisé) aux clients qui ont déjà la
  // page/l'app ouverte, sans attendre un rechargement — bug remonté le
  // 2026-12-25 ("le panier n'apparait pas dans l'app PWA si je ne
  // rafraichis pas"), même solution que relief.lu (voir PublicView.jsx et
  // db/schema-22-realtime-bags.sql pour la publication Postgres
  // correspondante, à exécuter une fois par l'utilisateur). Un INSERT
  // déclenche un loadBags() complet plutôt qu'une fusion manuelle : le
  // payload réaltime ne contient que les colonnes de "bags", pas la
  // jointure merchants(...) dont BagCard/BagDetailPage ont besoin pour
  // afficher le nom/l'adresse du commerçant.
  useEffect(() => {
    function isStillListed(row) {
      return row.status === "active" || row.status === "sold_out";
    }

    const channel = supabase
      .channel("public-bags-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "bags" }, () => loadBags())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "bags" }, (payload) => {
        setBags((current) => {
          if (!current) return current;
          const exists = current.some((b) => b.id === payload.new.id);
          if (!exists) return current;
          if (!isStillListed(payload.new)) {
            return current.filter((b) => b.id !== payload.new.id);
          }
          // Ne garde que les colonnes propres à "bags" du payload — merchants(...)
          // vient de la jointure initiale et n'existe pas dans payload.new.
          return current.map((b) => (b.id === payload.new.id ? { ...b, ...payload.new, merchants: b.merchants } : b));
        });
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "bags" }, (payload) => {
        setBags((current) => (current ? current.filter((b) => b.id !== payload.old.id) : current));
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  // Retour de Stripe Checkout — voir create-checkout-session (success_url/
  // cancel_url). "paid=1" ne veut pas dire payé avec certitude (le client
  // peut être revenu avant la confirmation), d'où la vérification de
  // payment_status en base plutôt que de se fier au seul paramètre d'URL.
  // Partagé : les 2 apps peuvent recevoir ce retour selon où la réservation
  // a été initiée.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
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
      // (déclenché au retour sur ?paid=0, voir l'effet plus haut) remet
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

  return {
    t,
    lang,
    setLang,
    bags,
    search,
    setSearch,
    suggestions,
    showSuggestions,
    setShowSuggestions,
    userPos,
    merchantLocations,
    locating,
    debounceRef,
    availableOnly,
    setAvailableOnly,
    favoritesOnly,
    setFavoritesOnly,
    reserving,
    setReserving,
    reserveEmail,
    setReserveEmail,
    reserveError,
    reserveLoading,
    paymentResult,
    setPaymentResult,
    legalModal,
    setLegalModal,
    user,
    userIdRef,
    showCustomerAuth,
    setShowCustomerAuth,
    showNotificationSettings,
    setShowNotificationSettings,
    ratings,
    reviewSubmitted,
    setReviewSubmitted,
    favoriteIds,
    toggleFavorite,
    isAdmin,
    loadBags,
    handleSearchChange,
    selectSuggestion,
    handleLocate,
    openReserve,
    handleReserve,
    sortedBags,
    isCovered,
  };
}
