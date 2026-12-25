import { useEffect, useState } from "react";
import { getMyVouchers } from "@shared/lib/vouchers";

// "Bons" (Profil → Gestion de compte) — voir db/schema-24-referral-vouchers.sql.
// Même pattern plein écran que ReservationsModal.jsx, charge ses propres
// données au montage plutôt que de dépendre d'un état déjà chargé ailleurs
// (ces bons ne sont consultés qu'ici, pas affichés en permanence comme
// "Mes réservations").
export default function VouchersScreen({ t, userId, onClose }) {
  const [vouchers, setVouchers] = useState(null);

  useEffect(() => {
    getMyVouchers(userId)
      .then(setVouchers)
      .catch(() => setVouchers([]));
  }, [userId]);

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.vouchers.title")}</h2>
      </div>
      <div className="reservations-screen-body">
        {vouchers === null && <p className="page-sub">{t("app.loading")}</p>}
        {vouchers?.length === 0 && <p className="page-sub">{t("pwa.vouchers.empty")}</p>}
        {vouchers?.map((v) => (
          <div key={v.id} className="panel" style={{ marginBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <b>{(v.amount_cents / 100).toFixed(2)} €</b>
            <span className={`chip-pill chip-${v.status}`}>{t(`pwa.vouchers.status.${v.status}`)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
