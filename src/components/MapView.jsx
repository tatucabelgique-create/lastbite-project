import { useMemo, useState } from "react";

// Carte simulée (pas de vraie carte interactive type Leaflet pour l'instant,
// voir LASTBITE.md Phase 11) — mais des positions réelles, projetées à
// partir de merchants.lat/lng sur un fond statique, pas des coordonnées
// inventées comme dans la maquette design-mockup.html de référence.
function projectPins(bags) {
  const withCoords = bags.filter((b) => b.merchants?.lat != null && b.merchants?.lng != null);
  if (!withCoords.length) return [];

  const lats = withCoords.map((b) => b.merchants.lat);
  const lngs = withCoords.map((b) => b.merchants.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = maxLat - minLat || 1;
  const lngSpan = maxLng - minLng || 1;

  return withCoords.map((bag) => ({
    bag,
    // Une seule position si tous les commerçants sont au même endroit (peu
    // de données test) — évite une division par une étendue nulle.
    x: 10 + ((bag.merchants.lng - minLng) / lngSpan) * 80,
    y: 10 + ((maxLat - bag.merchants.lat) / latSpan) * 80,
  }));
}

export default function MapView({ bags, onReserve }) {
  const pins = useMemo(() => projectPins(bags), [bags]);
  const [openId, setOpenId] = useState(null);

  if (!pins.length) {
    return <p className="empty">Aucune position disponible pour afficher la carte.</p>;
  }

  return (
    <div className="map-view" onClick={() => setOpenId(null)}>
      <div className="streets" />
      {pins.map(({ bag, x, y }) => (
        <div key={bag.id} style={{ position: "absolute", left: `${x}%`, top: `${y}%` }}>
          <div
            className={`pin ${bag.soldOut ? "sold-out" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setOpenId(openId === bag.id ? null : bag.id);
            }}
          >
            <span>🥡</span>
          </div>
          <div className={`map-popup ${openId === bag.id ? "open" : ""}`}>
            <b>{bag.merchants?.business_name}</b>
            {bag.soldOut ? (
              "Pas de paniers"
            ) : (
              <>
                {(bag.price_cents / 100).toFixed(2)} € ·{" "}
                <button type="button" className="btn small" style={{ marginTop: 6 }} onClick={() => onReserve(bag)}>
                  Réserver
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
