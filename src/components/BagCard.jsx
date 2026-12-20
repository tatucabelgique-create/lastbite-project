import { useEffect, useState } from "react";

// Mêmes constantes/fonctions que relief-project/src/components/BagCard.jsx
// (fonctionnalité "façon TGTG" déjà validée par l'utilisateur contre de
// vraies captures) — réduit aux champs que le schéma LastBite a vraiment
// (pas de notation/avis/favoris/régime/prix barré pour l'instant, Phase 11).
const CO2_KG_PER_BAG = 2.5;

const CATEGORY_LABEL = { boulangerie: "Boulangerie", epicerie: "Épicerie", restaurant: "Restaurant", autre: "Autre" };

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

export default function BagCard({ bag, onReserve, rating, isFavorite, onToggleFavorite }) {
  const countdown = useCountdown(bag.pickup_start, bag.pickup_end);
  const soldOut = bag.soldOut ?? (bag.status === "sold_out" || bag.quantity_left <= 0);
  // Même seuil que relief (taux de vente >= 66%, pas juste "il en reste 1" —
  // sinon un sachet publié à l'unité déclenche le badge sans avoir jamais
  // été réservé).
  const sellingFast = !soldOut && bag.quantity_total > 1 && (bag.quantity_total - bag.quantity_left) / bag.quantity_total >= 0.66;

  // Repli sur la bannière du commerçant si ce sachet précis n'a pas sa
  // propre photo (voir uploadMerchantBanner, lib/merchants.js) — même
  // logique que relief.lu.
  const thumbUrl = bag.image_url || bag.merchants?.banner_url;

  return (
    <div className={`card ${soldOut ? "is-sold-out" : ""}`}>
      <div className="thumb" style={thumbUrl ? { backgroundImage: `url('${thumbUrl}')` } : undefined}>
        {!thumbUrl && "🥡"}
        <div className={`pill-base badge-availability ${soldOut ? "badge-sold-out" : ""} ${sellingFast ? "badge-selling-fast" : ""}`}>
          {soldOut ? "Pas de paniers" : sellingFast ? "Part vite" : `${bag.quantity_left} disponible${bag.quantity_left > 1 ? "s" : ""}`}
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
        {bag.category && <div className="category-label">{CATEGORY_LABEL[bag.category] || bag.category}</div>}
        <h3>{bag.title}</h3>
        <div className="meta-row">
          <span className="icon">🕐</span>
          <span>Récupérer : {formatPickupWindow(bag.pickup_start, bag.pickup_end)}</span>
          {(isToday(bag.pickup_start) || isTomorrow(bag.pickup_start)) && (
            <span className="pill-base today-badge">{isToday(bag.pickup_start) ? "Aujourd'hui" : "Demain"}</span>
          )}
        </div>
        {(bag.merchants?.address || bag.merchants?.city) && (
          <div className="meta-row">
            <span className="icon">📍</span>
            <span>
              {[bag.merchants?.address, [bag.merchants?.postal_code, bag.merchants?.city].filter(Boolean).join(" "), bag.merchants?.country]
                .filter(Boolean)
                .join(", ")}
              {bag.distanceKm != null && ` · ${bag.distanceKm.toFixed(1)} km`}
            </span>
          </div>
        )}
        {!soldOut && <div className="countdown">{countdown}</div>}
        <div className="row" style={{ marginTop: 10 }}>
          <span>
            {bag.original_price_cents > bag.price_cents && (
              <span className="price-original">{(bag.original_price_cents / 100).toFixed(2)} €</span>
            )}
            <span className="price">{(bag.price_cents / 100).toFixed(2)} €</span>
          </span>
          <button type="button" className="btn small" disabled={soldOut} onClick={() => onReserve(bag)}>
            {soldOut ? "Épuisé" : "Réserver"}
          </button>
        </div>
        {!soldOut && <div className="pill-base co2-pill">🌍 ~{CO2_KG_PER_BAG} kg CO₂ économisés</div>}
      </div>
    </div>
  );
}
