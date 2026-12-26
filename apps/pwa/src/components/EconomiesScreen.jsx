import { useMemo, useState } from "react";

const MONTH_NAMES_FR = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const MONTH_NAMES_DE = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

// Même regroupement par mois que ReservationsModal.jsx (capture TGTG
// fournie par l'utilisateur, 2e écran "Économies réalisées" cette fois) —
// dupliqué ici plutôt que partagé, les deux écrans restent sinon
// indépendants l'un de l'autre (même choix que les autres petits
// utilitaires locaux de ce projet).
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

// Écran "Économies réalisées" — navigation mois par mois (le plus récent
// d'abord), calculée uniquement sur les réservations payées, comme
// reservationStats (PwaRoot.jsx). Réutilise la coquille plein écran de
// ReservationsModal.jsx (.reservations-screen) pour rester cohérent.
export default function EconomiesScreen({ reservations, lang, totalSavedCents, onClose }) {
  const monthNames = lang === "de" ? MONTH_NAMES_DE : MONTH_NAMES_FR;
  const paid = useMemo(() => reservations.filter((r) => r.payment_status === "paid"), [reservations]);
  const groups = useMemo(() => groupByMonth(paid), [paid]);
  const [index, setIndex] = useState(0);

  const current = groups[index];
  const stats = useMemo(() => {
    if (!current) return null;
    let originalCents = 0;
    let paidCents = 0;
    for (const r of current.items) {
      const original = r.bags?.original_price_cents ?? r.bags?.price_cents ?? 0;
      const price = r.bags?.price_cents ?? 0;
      originalCents += original * r.quantity;
      paidCents += price * r.quantity;
    }
    return { count: current.items.length, originalCents, paidCents, savedCents: Math.max(0, originalCents - paidCents) };
  }, [current]);

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>Économies réalisées</h2>
      </div>
      <div className="reservations-screen-body">
        {groups.length === 0 ? (
          <p className="page-sub">Pas encore de panier sauvé.</p>
        ) : (
          <>
            <div className="economies-panel">
              <div className="economies-nav">
                <button
                  type="button"
                  className="economies-nav-btn"
                  disabled={index >= groups.length - 1}
                  onClick={() => setIndex((i) => i + 1)}
                  aria-label="Mois précédent"
                >
                  ‹
                </button>
                <b>
                  {monthNames[current.month]} {current.year}
                </b>
                <button
                  type="button"
                  className="economies-nav-btn"
                  disabled={index <= 0}
                  onClick={() => setIndex((i) => i - 1)}
                  aria-label="Mois suivant"
                >
                  ›
                </button>
              </div>
              <div className="economies-row">
                <span className="economies-row-icon">🛍️</span>
                <span>Paniers Surprise sauvés :</span>
                <b>{stats.count}</b>
              </div>
              <div className="economies-row">
                <span className="economies-row-icon">🪙</span>
                <span>Valeur initiale :</span>
                <b>{(stats.originalCents / 100).toFixed(2)} €</b>
              </div>
              <div className="economies-row">
                <span className="economies-row-icon">💳</span>
                <span>Vous avez payé :</span>
                <b>{(stats.paidCents / 100).toFixed(2)} €</b>
              </div>
              <div className="economies-row economies-total-row">
                <span>Économies réalisées :</span>
                <b>{(stats.savedCents / 100).toFixed(2)} €</b>
              </div>
            </div>
          </>
        )}
      </div>
      <div className="reservations-screen-footer">
        <span className="reservations-screen-footer-icon" aria-hidden="true">
          💰
        </span>
        <span>Économies totales :</span>
        <b>{(totalSavedCents / 100).toFixed(2)} €</b>
      </div>
    </div>
  );
}
