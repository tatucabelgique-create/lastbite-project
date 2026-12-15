import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { useI18n } from "./lib/i18n.jsx";

// Coquille minimale (Phase 4) — lit et affiche les vrais sachets depuis
// Supabase, sans auth ni réservation. S'étoffera dans les phases suivantes.
export default function App() {
  const { t } = useI18n();
  const [bags, setBags] = useState(null); // null = en cours de chargement

  useEffect(() => {
    supabase
      .from("bags")
      .select("id, title, description, price_cents, pickup_start, pickup_end, merchants(business_name, city)")
      .eq("status", "active")
      .gt("quantity_left", 0)
      .then(({ data }) => setBags(data || []));
  }, []);

  if (bags === null) return <p>{t("app.loading")}</p>;

  return (
    <div style={{ maxWidth: 480, margin: "40px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <h1>LastBite</h1>
      {bags.length === 0 && <p>{t("app.empty")}</p>}
      {bags.map((bag) => (
        <div key={bag.id} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, marginBottom: 12 }}>
          <strong>{bag.title}</strong>
          <p style={{ margin: "4px 0", color: "#666" }}>
            {bag.merchants?.business_name} — {bag.merchants?.city}
          </p>
          <p style={{ margin: "4px 0" }}>{(bag.price_cents / 100).toFixed(2)} €</p>
        </div>
      ))}
    </div>
  );
}
