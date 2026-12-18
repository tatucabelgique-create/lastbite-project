import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { useI18n } from "./lib/i18n.jsx";
import { haversineKm, searchPlaces } from "./lib/geolocation";
import { consumePendingView } from "./lib/auth";
import MerchantAuth from "./components/MerchantAuth.jsx";

// Coquille minimale (Phase 4) + filtre de localisation (Phase 5) + inscription
// commerçant (Phase 6, lien ci-dessous). Toujours sans réservation — Phase 7.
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

  useEffect(() => {
    supabase
      .from("bags")
      .select("id, title, description, price_cents, pickup_start, pickup_end, merchants(business_name, city, lat, lng)")
      .eq("status", "active")
      .gt("quantity_left", 0)
      .then(({ data }) => setBags(data || []));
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
        </div>
      ))}
    </div>
  );
}
