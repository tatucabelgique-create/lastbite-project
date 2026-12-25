import { useEffect, useState } from "react";
import { listMerchants, setMerchantVerified } from "@shared/lib/merchants";

// Même structure que relief-project/src/components/MerchantVerification.jsx,
// réduite : pas d'EditMerchantModal ni d'AdminPublishBagModal (pas de champs
// financiers à éditer côté LastBite pour l'instant, et publier à la place
// d'un commerçant n'a pas été demandé) — juste approuver/suspendre.
export default function MerchantVerification() {
  const [merchants, setMerchants] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      setMerchants(await listMerchants());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function toggle(id, verified) {
    setBusyId(id);
    setError("");
    try {
      await setMerchantVerified(id, verified);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (merchants === null) return <p className="page-sub">Chargement…</p>;

  const pending = merchants.filter((m) => !m.verified);
  const verified = merchants.filter((m) => m.verified);

  return (
    <div className="panel">
      <h2>Commerçants à vérifier {pending.length > 0 && `(${pending.length})`}</h2>
      {pending.length === 0 && <p className="page-sub">Aucune demande en attente.</p>}
      {pending.map((m) => (
        <div key={m.id} style={{ borderTop: "1px solid var(--line)", padding: "14px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {m.logo_url && (
              <img src={m.logo_url} alt="" loading="lazy" style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover" }} />
            )}
            <strong>{m.business_name}</strong>
          </div>
          <p className="page-sub" style={{ margin: "4px 0" }}>
            {[m.address, [m.postal_code, m.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")} ({m.country})
          </p>
          <p className="page-sub" style={{ margin: "4px 0" }}>
            {m.phone || "Pas de téléphone"} — {m.registration_number || "Pas de n° d'immatriculation"}
          </p>
          <p className="page-sub" style={{ margin: "4px 0" }}>{m.email || "Pas d'email"}</p>
          <p className="page-sub" style={{ margin: "4px 0", color: m.stripe_account_id ? "var(--sage)" : "var(--honey-dim)" }}>
            {m.stripe_account_id ? "✓ Compte Stripe connecté" : "⚠ Pas encore de compte Stripe"}
          </p>
          <p className="page-sub" style={{ margin: "4px 0", color: m.lat != null && m.lng != null ? "var(--sage)" : "var(--honey-dim)" }}>
            {m.lat != null && m.lng != null ? "✓ Positionné sur la carte" : "⚠ Pas de position GPS — n'apparaîtra pas sur la carte"}
          </p>
          <button className="btn small" disabled={busyId === m.id} onClick={() => toggle(m.id, true)}>
            {busyId === m.id ? "…" : "Approuver"}
          </button>
        </div>
      ))}

      <h2 style={{ marginTop: 28 }}>Commerçants vérifiés {verified.length > 0 && `(${verified.length})`}</h2>
      {verified.length === 0 && <p className="page-sub">Aucun commerçant vérifié pour l'instant.</p>}
      {verified.map((m) => (
        <div key={m.id} style={{ borderTop: "1px solid var(--line)", padding: "14px 0" }}>
          <strong>{m.business_name}</strong>
          <p className="page-sub" style={{ margin: "4px 0" }}>
            {[m.address, [m.postal_code, m.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")} ({m.country})
          </p>
          <button className="btn secondary small" disabled={busyId === m.id} onClick={() => toggle(m.id, false)}>
            {busyId === m.id ? "…" : "Suspendre"}
          </button>
        </div>
      ))}

      {error && <p className="error-msg">{error}</p>}
    </div>
  );
}
