import { useMemo, useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";
import { addReview } from "@shared/lib/reviews";

const MONTH_NAMES_FR = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const MONTH_NAMES_DE = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

// Regroupe par mois de création (le plus récent en premier) — même
// principe que la capture TGTG fournie par l'utilisateur ("Décembre 2024 —
// Sauvés : 2", etc.).
function groupByMonth(reservations) {
  const groups = new Map();
  for (const r of reservations) {
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!groups.has(key)) groups.set(key, { year: d.getFullYear(), month: d.getMonth(), items: [] });
    groups.get(key).items.push(r);
  }
  return [...groups.values()].sort((a, b) => b.year - a.year || b.month - a.month);
}

function StarsRow({ rating, interactive, sending, onRate }) {
  return (
    <div style={{ display: "flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!interactive || sending}
          onClick={() => onRate(n)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            fontSize: 20,
            cursor: interactive ? "pointer" : "default",
            color: n <= rating ? "var(--honey)" : "var(--line)",
          }}
        >
          ★
        </button>
      ))}
    </div>
  );
}

// "Toutes les réservations" — écran plein (pas une sheet comme les autres
// modales) pour coller à la capture TGTG fournie par l'utilisateur :
// groupé par mois, une étoile cliquable note directement depuis la carte
// (pas de champ commentaire ici — celui-ci reste proposé sur la carte de
// la dernière réservation, en haut de l'onglet Profil).
export default function ReservationsModal({ reservations, onReviewDone, onClose }) {
  const { t, lang } = useI18n();
  const [ratingInProgress, setRatingInProgress] = useState(null);

  const groups = useMemo(() => groupByMonth(reservations), [reservations]);
  const monthNames = lang === "de" ? MONTH_NAMES_DE : MONTH_NAMES_FR;

  async function handleRate(r, n) {
    setRatingInProgress(r.id);
    try {
      await addReview(r.id, r.bags.merchant_id, n, null);
      onReviewDone();
    } catch {
      // Avis déjà existant ou souci ponctuel — pas de blocage, l'utilisateur
      // peut réessayer depuis la carte du haut (formulaire complet).
    } finally {
      setRatingInProgress(null);
    }
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.myReservations")}</h2>
      </div>
      <div className="reservations-screen-body">
        {groups.length === 0 && <p className="page-sub">{t("pwa.noReservations")}</p>}
        {groups.map((g) => (
          <div key={`${g.year}-${g.month}`} className="reservations-month-group">
            <div className="reservations-month-header">
              <h3>
                {monthNames[g.month]} {g.year}
              </h3>
              <span>
                {t("pwa.savedCount")} : {g.items.length}
              </span>
            </div>
            {g.items.map((r) => {
              const rating = r.reviews?.[0]?.rating ?? 0;
              const canReview = r.payment_status === "paid" && r.status !== "cancelled" && !rating;
              const businessName = r.bags?.merchants?.business_name ?? r.bags?.title ?? "—";
              return (
                <div key={r.id} className="reservation-card">
                  <div className="reservation-card-logo">
                    {r.bags?.merchants?.logo_url ? <img src={r.bags.merchants.logo_url} alt="" /> : <span>{businessName[0]}</span>}
                    <span className="reservation-card-badge">✓</span>
                  </div>
                  <div className="reservation-card-info">
                    <b>{businessName}</b>
                    <StarsRow rating={rating} interactive={canReview} sending={ratingInProgress === r.id} onRate={(n) => handleRate(r, n)} />
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="reservations-screen-footer">
        <span className="reservations-screen-footer-icon" aria-hidden="true">
          🛍️
        </span>
        <span>{t("pwa.total")} :</span>
        <b>{reservations.length}</b>
      </div>
    </div>
  );
}
