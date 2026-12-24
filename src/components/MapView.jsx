import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
// CSS de leaflet.markercluster — comme leaflet.css (voir lib/leafletIcon.js),
// nécessaire seulement ici (onglet Parcourir), jamais au chargement initial.
// Un seul fichier CSS dans cette version du paquet (2.0.0) — pas de
// "MarkerCluster.css" séparé comme dans les versions plus anciennes/la
// documentation habituelle.
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { merchantMarkerIcon, userLocationIcon, clusterIcon } from "@shared/lib/leafletIcon";

// Bruxelles — pas de centre géographique naturel pour un projet BE/FR/DE
// (contrairement au Luxembourg pour relief.lu), mais c'est le point le plus
// central des 3 marchés visés, un repli raisonnable tant qu'aucun
// commerçant/position utilisateur n'est connu.
const LASTBITE_CENTER = [50.85, 4.35];

// Leaflet ne détecte pas tout seul qu'un conteneur masqué (display:none /
// hauteur 0, ex. le toggle Liste/Carte) reprend une taille normale — sans ce
// recalcul explicite, la carte réapparaît coupée/mal centrée tant qu'on
// n'interagit pas avec elle (même pattern que relief.lu).
function InvalidateOnShow({ trigger }) {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 50);
    return () => clearTimeout(id);
  }, [trigger]);
  return null;
}

// react-leaflet n'applique "center"/"zoom" qu'au montage initial de
// MapContainer, pas de façon réactive — sans ce composant, cliquer sur
// "Utiliser l'emplacement actuel" changerait bien userPos mais la carte déjà
// montée resterait sur son centre d'origine.
function RecenterOnChange({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null) map.setView([lat, lng], map.getZoom());
  }, [lat, lng]);
  return null;
}

export default function MapView({ bags, userPos, invalidateKey, onReserve }) {
  const merchants = {};
  // !bag.soldOut : un panier épuisé ou dont le créneau de retrait est déjà
  // passé (voir sortedBags, App.jsx) ne doit pas faire apparaître son
  // commerçant comme "disponible" avec un bouton "Réserver" actif sur la
  // carte — la vue Liste grise déjà ces paniers, la carte les ignorait
  // totalement (retour utilisateur : des paniers non réservables
  // affichaient quand même "Réserver" en vue Carte).
  for (const bag of bags.filter((b) => !b.soldOut)) {
    const m = bag.merchants;
    if (!m || m.lat == null || m.lng == null) continue;
    const id = bag.merchant_id;
    if (!merchants[id]) merchants[id] = { ...m, merchantId: id, bags: [] };
    merchants[id].bags.push(bag);
  }
  const merchantList = Object.values(merchants);

  if (!merchantList.length) {
    return <p className="empty">Aucune position disponible pour afficher la carte.</p>;
  }

  const center = userPos ? [userPos.lat, userPos.lng] : [merchantList[0].lat, merchantList[0].lng] || LASTBITE_CENTER;

  return (
    <div className="map-container">
      <MapContainer center={center} zoom={12} scrollWheelZoom={false} style={{ width: "100%", height: "100%" }}>
        {invalidateKey !== undefined && <InvalidateOnShow trigger={invalidateKey} />}
        {userPos && <RecenterOnChange lat={userPos.lat} lng={userPos.lng} />}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {userPos && <Marker position={[userPos.lat, userPos.lng]} icon={userLocationIcon()} />}
        {/* Regroupement en pastilles numérotées quand plusieurs commerçants
            proches fusionnent en dézoomant (demandé par l'utilisateur sur
            capture TGTG) — sans ça, les pins se chevauchent et deviennent
            illisibles dès qu'il y a un peu de densité. */}
        <MarkerClusterGroup iconCreateFunction={(cluster) => clusterIcon(cluster.getChildCount())} maxClusterRadius={55}>
          {merchantList.map((m) => (
            <Marker key={m.merchantId} position={[m.lat, m.lng]} icon={merchantMarkerIcon(m.logo_url, m.business_name)}>
              <Popup>
                <b>{m.business_name}</b>
                <br />
                {m.bags.length} panier{m.bags.length > 1 ? "s" : ""} disponible{m.bags.length > 1 ? "s" : ""}
                <br />
                <button
                  type="button"
                  className="btn small"
                  style={{ marginTop: 6 }}
                  onClick={() => onReserve(m.bags[0])}
                >
                  Réserver
                </button>
              </Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>
      </MapContainer>
    </div>
  );
}
