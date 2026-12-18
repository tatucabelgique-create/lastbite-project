import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { useI18n } from "./lib/i18n.jsx";
import { haversineKm, searchPlaces } from "./lib/geolocation";

// Coquille minimale (Phase 4) + filtre de localisation (Phase 5, option 1 :
// texte libre + géocodage, pas de liste de villes fermée — voir
// src/lib/geolocation.js). Toujours sans auth ni réservation.
export default function App() {
  const { t } = useI18n();
  const [bags, setBags] = useState(null); // null = en cours de chargement
  const [search, setSearch] = useState("");
  const [userPos, setUserPos] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    supabase
      .from("bags")
      .select("id, title, description, price_cents, pickup_start, pickup_end, merchants(business_name, city, lat, lng)")
      .eq("status", "active")
      .gt("quantity_left", 0)
      .then(({ data }) => setBags(data || []));
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    if (!search.trim()) {
      setUserPos(null);
      return;
    }
    setSearching(true);
    const results = await searchPlaces(search);
    setUserPos(results[0] || null);
    setSearching(false);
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

  if (bags === null) return <p>{t("app.loading")}</p>;

  return (
    <div style={{ maxWidth: 480, margin: "40px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <h1>LastBite</h1>
      <form onSubmit={handleSearch} style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Bruxelles, Paris, Berlin…"
          style={{ flex: 1, padding: 8, borderRadius: 8, border: "1px solid #ccc" }}
        />
        <button type="submit" disabled={searching}>
          {searching ? "…" : "Chercher"}
        </button>
      </form>
      {sortedBags.length === 0 && <p>{t("app.empty")}</p>}
      {sortedBags.map((bag) => (
        <div key={bag.id} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, marginBottom: 12 }}>
          <strong>{bag.title}</strong>
          <p style={{ margin: "4px 0", color: "#666" }}>
            {bag.merchants?.business_name} — {bag.merchants?.city}
            {bag.distanceKm != null && ` · ${bag.distanceKm.toFixed(1)} km`}
          </p>
          <p style={{ margin: "4px 0" }}>{(bag.price_cents / 100).toFixed(2)} €</p>
        </div>
      ))}
    </div>
  );
}
