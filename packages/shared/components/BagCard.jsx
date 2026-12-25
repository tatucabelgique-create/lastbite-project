import { useEffect, useState } from "react";

// Mêmes constantes/fonctions que relief-project/src/components/BagCard.jsx
// (fonctionnalité "façon TGTG" déjà validée par l'utilisateur contre de
// vraies captures) — réduit aux champs que le schéma LastBite a vraiment
// (pas de notation/avis/favoris/régime/prix barré pour l'instant, Phase 11).
const CO2_KG_PER_BAG = 2.5;

function formatPickupWindow(startISO, endISO) {
  const s = new Date(startISO);
  const e = new Date(endISO);
  const opts = { hour: "2-digit", minute: "2-digit" };
  return s.toLocaleTimeString("fr-FR", opts) + " – " + e.toLocaleTimeString("fr-FR", opts);
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function isTomorrow(iso) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return new Date(iso).toDateString() === tomorrow.toDateString();
}

function formatDuration(ms) {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}

function useCountdown(startISO, endISO) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const start = new Date(startISO).getTime();
  const end = new Date(endISO).getTime();
  if (now >= end) return "Clôturé";
  if (now < start) return `Ouvre à ${new Date(startISO).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
  return `Ferme dans ${formatDuration(end - now)}`;
}

export default function BagCard({ bag, onReserve, rating, isFavorite, onToggleFavorite, showReserveButton }) {
  const countdown = useCountdown(bag.pickup_start, bag.pickup_end);
  // bag.soldOut vient déjà pré-calculé de sortedBags (App.jsx) dans tous les
  // cas réels d'utilisation — ce repli ne sert qu'à ne jamais regresser
  // silencieusement si BagCard est un jour appelé avec un bag "brut" ; il
  // doit donc appliquer exactement la même règle (épuisé OU créneau déjà
  // passé), pas une version appauvrie qui omettrait le créneau.
  const soldOut =
    bag.soldOut ?? (bag.status === "sold_out" || bag.quantity_left <= 0 || new Date(bag.pickup_end).getTime() <= Date.now());
  // Même seuil que relief (taux de vente >= 66%, pas juste "il en reste 1" —
  // sinon un sachet publié à l'unité déclenche le badge sans avoir jamais
  // été réservé).
  const sellingFast = !soldOut && bag.quantity_total > 1 && (bag.quantity_total - bag.quantity_left) / bag.quantity_total >= 0.66;

  // Repli sur la bannière du commerçant si ce sachet précis n'a pas sa
  // propre photo (voir uploadMerchantBanner, lib/merchants.js) — même
  // logique que relief.lu.
  const thumbUrl = bag.image_url || bag.merchants?.banner_url;

  // Carte entière cliquable SEULEMENT sur le web (showReserveButton absent) —
  // le vrai TGTG n'a pas de bouton sur sa grille (capture d'écran utilisateur
  // à l'appui) : on tape la carte pour aller sur la fiche produit, une simple
  // navigation sans conséquence. Dans la PWA (showReserveButton=true),
  // onReserve ouvre directement le vrai flux de réservation (paiement) — une
  // vraie action métier, pas juste une navigation (retour utilisateur :
  // "garder le bouton reserver sur la PWA c'est la logique metier"), donc la
  // carte elle-même ne déclenche rien et seul le bouton explicite réserve,
  // pour éviter qu'un tap par inadvertance sur la carte n'ouvre le paiement.
  function handleCardClick() {
    if (!showReserveButton && !soldOut) onReserve(bag);
  }

  return (
    <div
      className={`card ${soldOut ? "is-sold-out" : ""}`}
      onClick={showReserveButton ? undefined : handleCardClick}
      role={showReserveButton ? undefined : "button"}
      tabIndex={showReserveButton || soldOut ? -1 : 0}
      onKeyDown={
        showReserveButton
          ? undefined
          : (e) => {
              if (!soldOut && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                handleCardClick();
              }
            }
      }
    >
      <div className="thumb" style={thumbUrl ? { backgroundImage: `url('${thumbUrl}')` } : undefined}>
        {!thumbUrl && "🥡"}
        <div className={`pill-base badge-availability ${soldOut ? "badge-sold-out" : ""} ${sellingFast ? "badge-selling-fast" : ""}`}>
          {soldOut ? "Épuisé" : sellingFast ? "Part vite" : `${bag.quantity_left} disponible${bag.quantity_left > 1 ? "s" : ""}`}
        </div>
        {rating && (
          <div className="pill-base badge-rating">
            ★ {rating.avg.toFixed(1)}
          </div>
        )}
        {bag.merchants?.logo_url && (
          <div className="merchant-logo">
            <img src={bag.merchants.logo_url} alt="" loading="lazy" />
          </div>
        )}
      </div>
      <div className="body">
        <div className="merchant row">
          <span>{bag.merchants?.business_name}</span>
          {onToggleFavorite && (
            <button
              type="button"
              className={`favorite-btn ${isFavorite ? "active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(bag.merchant_id);
              }}
              title={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            >
              {isFavorite ? "♥" : "♡"}
            </button>
          )}
        </div>
        <h3>{bag.title}</h3>
        <div className="meta">
          {isToday(bag.pickup_start) ? "À récupérer aujourd'hui" : isTomorrow(bag.pickup_start) ? "À récupérer demain" : "Retrait"}{" "}
          {formatPickupWindow(bag.pickup_start, bag.pickup_end)}
          {bag.distanceKm != null && <> · {bag.distanceKm.toFixed(1)} km</>}
        </div>
        {!soldOut && <div className="countdown">{countdown}</div>}
        <div className="row" style={{ marginTop: 10 }}>
          <span>
            {bag.original_price_cents > bag.price_cents && (
              <span className="price-original">{(bag.original_price_cents / 100).toFixed(2)} €</span>
            )}
            <span className="price">{(bag.price_cents / 100).toFixed(2)} €</span>
          </span>
          {showReserveButton && (
            <button
              type="button"
              className="btn small"
              disabled={soldOut}
              onClick={(e) => {
                e.stopPropagation();
                onReserve(bag);
              }}
            >
              {soldOut ? "Épuisé" : "Réserver"}
            </button>
          )}
        </div>
        {!soldOut && <div className="pill-base co2-pill">🌍 ~{CO2_KG_PER_BAG} kg CO₂ économisés</div>}
      </div>
    </div>
  );
}
