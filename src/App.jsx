import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { useI18n } from "./lib/i18n.jsx";
import { haversineKm, searchPlaces } from "./lib/geolocation";
import { consumePendingView } from "./lib/auth";
import { reserveBag, getReservation, releaseReservation } from "./lib/reservations";
import { createCheckoutSession } from "./lib/payments";
import MerchantAuth from "./components/MerchantAuth.jsx";
import LegalModal from "./components/LegalModal.jsx";

// Coquille minimale (Phase 4) + filtre de localisation (Phase 5) + inscription
// commerçant (Phase 6) + réservation sans paiement (Phase 7, ci-dessous).
export default function App() {
  const { t } = useI18n();
  // Restaure la vue "merchant" après un retour de lien magique (voir
  // sendMagicLink/consumePendingView, lib/auth.js) — sans ça, cliquer le
  // lien reçu par email ramène toujours sur la vue client par défaut.
  const [view, setView] = useState(() => consumePendingView() || "public"); // "public" | "merchant"
  const [bags, setBags] = useState(null); // null = en cours de chargement
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [userPos, setUserPos] = useState(null);
  const debounceRef = useRef(null);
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

  useEffect(() => {
    supabase
      .from("bags")
      .select("id, title, description, price_cents, pickup_start, pickup_end, merchants(business_name, city, lat, lng)")
      .eq("status", "active")
      .gt("quantity_left", 0)
      .then(({ data }) => setBags(data || []));

    // Retour de Stripe Checkout — voir create-checkout-session (success_url/
    // cancel_url). "paid=1" ne veut pas dire payé avec certitude (le client
    // peut être revenu avant la confirmation), d'où la vérification de
    // payment_status en base plutôt que de se fier au seul paramètre d'URL.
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
              r.payment_status === "paid" ? { status: "paid", pickup_code: r.pickup_code } : { status: "pending" }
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

  function openReserve(bag) {
    setReserving(bag);
    setReserveEmail("");
    setReserveError("");
  }

  async function handleReserve(e) {
    e.preventDefault();
    setReserveLoading(true);
    setReserveError("");
    try {
      // reserveBag décrémente déjà le stock (payment_status='pending') — si
      // la redirection Stripe échoue ou si le client annule, releaseReservation
      // (déclenché au retour sur ?paid=0, voir le useEffect plus haut) remet
      // le sachet en stock.
      const result = await reserveBag(reserving.id, reserveEmail.trim(), 1);
      const url = await createCheckoutSession(result.reservation_id);
      window.location.href = url;
    } catch (err) {
      setReserveError(err.message || "Une erreur est survenue.");
      setReserveLoading(false);
    }
  }

  const sortedBags = useMemo(() => {
    if (!bags) return [];
    const withDistance = bags.map((b) => ({
      ...b,
      distanceKm:
        userPos && b.merchants?.lat != null
          ? haversineKm(userPos.lat, userPos.lng, b.merchants.lat, b.merchants.lng)
          : null,
    }));
    if (!userPos) return withDistance;
    return [...withDistance].sort((a, b) => {
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  }, [bags, userPos]);

  if (view === "merchant") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setView("public")}
          style={{ position: "fixed", top: 16, left: 16, background: "none", border: "none", cursor: "pointer" }}
        >
          ← Retour
        </button>
        <MerchantAuth />
      </div>
    );
  }

  if (bags === null) return <p>{t("app.loading")}</p>;

  return (
    <div style={{ maxWidth: 480, margin: "40px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>LastBite</h1>
        <button type="button" onClick={() => setView("merchant")} style={{ background: "none", border: "1px solid #ccc", borderRadius: 8, padding: "6px 12px", cursor: "pointer" }}>
          Je suis commerçant
        </button>
      </div>
      <div style={{ position: "relative", marginBottom: 20 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          placeholder="Bruxelles, Paris, Berlin…"
          style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc" }}
        />
        {showSuggestions && suggestions.length > 0 && (
          <ul
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              margin: "4px 0 0",
              padding: 0,
              listStyle: "none",
              background: "#fff",
              border: "1px solid #ddd",
              borderRadius: 8,
              zIndex: 10,
              maxHeight: 200,
              overflowY: "auto",
            }}
          >
            {suggestions.map((place, i) => (
              <li key={i}>
                {/* onMouseDown plutôt que onClick : se déclenche avant le
                    onBlur de l'input, sinon la liste se ferme avant que le
                    clic ne soit traité. */}
                <button
                  type="button"
                  onMouseDown={() => selectSuggestion(place)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 12px",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  {place.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {sortedBags.length === 0 && <p>{t("app.empty")}</p>}
      {sortedBags.map((bag) => (
        <div key={bag.id} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, marginBottom: 12 }}>
          <strong>{bag.title}</strong>
          <p style={{ margin: "4px 0", color: "#666" }}>
            {bag.merchants?.business_name} — {bag.merchants?.city}
            {bag.distanceKm != null && ` · ${bag.distanceKm.toFixed(1)} km`}
          </p>
          <p style={{ margin: "4px 0" }}>{(bag.price_cents / 100).toFixed(2)} €</p>
          <button
            type="button"
            onClick={() => openReserve(bag)}
            style={{ marginTop: 8, padding: "8px 16px", border: "1px solid #ccc", borderRadius: 8, cursor: "pointer" }}
          >
            Réserver
          </button>
        </div>
      ))}

      {reserving && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, maxWidth: 360, width: "100%" }}>
            <form onSubmit={handleReserve}>
              <h3>Réserver "{reserving.title}"</h3>
              <input
                type="email"
                required
                value={reserveEmail}
                onChange={(e) => setReserveEmail(e.target.value)}
                placeholder="ton@email.com"
                style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
              />
              {reserveError && <p style={{ color: "crimson" }}>{reserveError}</p>}
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => setReserving(null)} style={{ flex: 1, padding: 10 }}>
                  Annuler
                </button>
                <button type="submit" disabled={reserveLoading} style={{ flex: 1, padding: 10 }}>
                  {reserveLoading ? "…" : "Payer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {paymentResult && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, maxWidth: 360, width: "100%", textAlign: "center" }}>
            {paymentResult.status === "paid" && (
              <>
                <h3>Réservation confirmée</h3>
                <p>Présente ce code au retrait :</p>
                <p style={{ fontSize: 28, fontWeight: 700, letterSpacing: 2 }}>{paymentResult.pickup_code}</p>
              </>
            )}
            {paymentResult.status === "cancelled" && <p>Paiement annulé — ton panier a été libéré.</p>}
            {paymentResult.status === "pending" && <p>Paiement en cours de confirmation, réessaie dans un instant.</p>}
            {paymentResult.status === "error" && <p>Une erreur est survenue, contacte-nous si le paiement a bien été débité.</p>}
            <button type="button" onClick={() => setPaymentResult(null)} style={{ width: "100%", padding: 10, marginTop: 12 }}>
              Fermer
            </button>
          </div>
        </div>
      )}

      <footer style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", marginTop: 40, fontSize: 12, color: "#999" }}>
        <button type="button" onClick={() => setLegalModal("mentions")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: "#999" }}>
          Mentions légales
        </button>
        <button type="button" onClick={() => setLegalModal("confidentialite")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: "#999" }}>
          Confidentialité
        </button>
        <button type="button" onClick={() => setLegalModal("cguClients")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: "#999" }}>
          CGU Clients
        </button>
        <button type="button" onClick={() => setLegalModal("cguCommercants")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: "#999" }}>
          CGU Commerçants
        </button>
        <button type="button" onClick={() => setLegalModal("cookies")} style={{ background: "none", border: "none", textDecoration: "underline", cursor: "pointer", color: "#999" }}>
          Cookies
        </button>
      </footer>

      <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
}
