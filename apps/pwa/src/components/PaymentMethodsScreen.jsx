import { useEffect, useState } from "react";
import { listPaymentMethods, createSetupSession, deletePaymentMethod } from "@shared/lib/paymentMethods";

// "Cartes de paiement" (Profil → Gestion de compte) — voir
// db/schema-25-saved-cards.sql. Même pattern plein écran que
// VouchersScreen.jsx, charge ses propres données au montage. "Ajouter une
// carte" redirige vers un Stripe Checkout hébergé en mode "setup" — aucune
// donnée bancaire ne transite par LastBite, même principe que l'onboarding
// Stripe Connect des commerçants.
export default function PaymentMethodsScreen({ t, onClose }) {
  const [methods, setMethods] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  function reload() {
    listPaymentMethods()
      .then(setMethods)
      .catch(() => setMethods([]));
  }

  useEffect(reload, []);

  async function handleAdd() {
    setAdding(true);
    try {
      const url = await createSetupSession();
      window.location.href = url;
    } catch {
      setAdding(false);
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);
    try {
      await deletePaymentMethod(id);
      setMethods((prev) => prev.filter((m) => m.id !== id));
    } catch {
      // Laisse la carte affichée — l'utilisateur peut réessayer.
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.paymentMethods.title")}</h2>
      </div>
      <div className="reservations-screen-body">
        {methods === null && <p className="page-sub">{t("app.loading")}</p>}
        {methods?.length === 0 && <p className="page-sub">{t("pwa.paymentMethods.empty")}</p>}
        {methods?.map((m) => (
          <div
            key={m.id}
            className="panel"
            style={{ marginBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}
          >
            <span>
              {m.brand?.toUpperCase()} •••• {m.last4} — {String(m.exp_month).padStart(2, "0")}/{m.exp_year}
            </span>
            <button
              type="button"
              className="link-btn"
              disabled={deletingId === m.id}
              onClick={() => handleDelete(m.id)}
            >
              {deletingId === m.id ? "…" : t("common.delete")}
            </button>
          </div>
        ))}
        <button type="button" className="btn block" style={{ marginTop: 10 }} disabled={adding} onClick={handleAdd}>
          {adding ? "…" : t("pwa.paymentMethods.add")}
        </button>
      </div>
    </div>
  );
}
