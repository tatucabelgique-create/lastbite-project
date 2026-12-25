import { useRef, useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";
import { searchBusinesses } from "@shared/lib/geolocation";
import { submitBusinessRecommendation } from "@shared/lib/businessRecommendations";

const REASON_KEYS = ["quality", "discounts", "otherLocations", "moreLikeThis", "wellLocated", "other"];
const MAP_ZOOM = 16;
const TILE_SIZE = 256;

// Pas de service de "static map" gratuit fiable sans clé API (le service
// staticmap.openstreetmap.de supposé exister ne résout même pas) — on
// calcule directement la tuile OpenStreetMap brute qui contient le point
// (formule slippy-map standard) et on positionne un pin en overlay CSS à la
// position exacte à l'intérieur de cette tuile, plutôt que d'ajouter une
// dépendance Leaflet pour un simple aperçu non interactif.
function tileForPoint(lat, lng, zoom) {
  const n = 2 ** zoom;
  const xFrac = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFrac = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const x = Math.floor(xFrac);
  const y = Math.floor(yFrac);
  return { x, y, pxX: (xFrac - x) * TILE_SIZE, pxY: (yFrac - y) * TILE_SIZE };
}

// "Recommander un commerce" (onglet Profil) — fidèle à la capture TGTG
// fournie par l'utilisateur : recherche du commerce, aperçu carte + adresse,
// puis choix d'une raison qui envoie directement la suggestion (pas de
// bouton "Envoyer" séparé, comme dans la capture). Pas de numéro de
// téléphone affiché : Photon/OpenStreetMap (notre géocodeur, gratuit et
// sans clé API) ne l'expose pas, contrairement à Google Places utilisé par
// TGTG — volontairement absent plutôt qu'inventé.
export default function RecommendBusinessModal({ userId, onClose }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [sending, setSending] = useState(null); // clé de la raison en cours d'envoi
  const [done, setDone] = useState(false);
  const debounceRef = useRef(null);

  function handleChange(value) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim()) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSuggestions(await searchBusinesses(value));
    }, 300);
  }

  async function handleReason(reasonKey) {
    setSending(reasonKey);
    try {
      await submitBusinessRecommendation({
        userId,
        name: selected.name,
        address: selected.address,
        lat: selected.lat,
        lng: selected.lng,
        reasonKey,
      });
      setDone(true);
    } catch {
      // Pas critique — l'utilisateur peut simplement refermer et réessayer.
    } finally {
      setSending(null);
    }
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.recommendBusiness")}</h2>
      </div>
      <div className="reservations-screen-body">
        {done ? (
          <p className="success-msg">{t("pwa.recommend.thanks")}</p>
        ) : !selected ? (
          <>
            <div className="search-row-inner browse-search">
              <span className="icon">🔍</span>
              <input
                type="text"
                value={query}
                onChange={(e) => handleChange(e.target.value)}
                placeholder={t("pwa.recommend.searchPlaceholder")}
                autoFocus
              />
            </div>
            {!query && (
              <p className="page-sub" style={{ marginTop: 16 }}>
                {t("pwa.recommend.prompt")}
              </p>
            )}
            {suggestions.length > 0 && (
              <ul className="suggestions" style={{ position: "static", boxShadow: "none", margin: "10px 0 0" }}>
                {suggestions.map((s, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setSelected(s)}>
                      <b>{s.name}</b>
                      {s.address ? `, ${s.address}` : ""}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            {(() => {
              const tile = tileForPoint(selected.lat, selected.lng, MAP_ZOOM);
              return (
                <div style={{ position: "relative", width: TILE_SIZE, height: TILE_SIZE, margin: "0 auto 14px", borderRadius: 14, overflow: "hidden" }}>
                  <img
                    src={`https://tile.openstreetmap.org/${MAP_ZOOM}/${tile.x}/${tile.y}.png`}
                    alt=""
                    width={TILE_SIZE}
                    height={TILE_SIZE}
                    style={{ display: "block" }}
                  />
                  <span
                    aria-hidden="true"
                    style={{ position: "absolute", left: tile.pxX, top: tile.pxY, transform: "translate(-50%, -100%)", fontSize: 28, lineHeight: 1 }}
                  >
                    📍
                  </span>
                </div>
              );
            })()}
            <b style={{ fontSize: 17 }}>{selected.name}</b>
            <p className="page-sub">{selected.address}</p>
            <h3 className="account-section-title" style={{ marginTop: 22 }}>
              {t("pwa.recommend.question")}
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
              {REASON_KEYS.map((key) => (
                <button key={key} type="button" className="btn block" disabled={!!sending} onClick={() => handleReason(key)}>
                  {sending === key ? "…" : t(`pwa.recommend.reason.${key}`)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
