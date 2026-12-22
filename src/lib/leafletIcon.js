import L from "leaflet";
// Même pattern que relief.lu : n'importer leaflet.css qu'ici, jamais depuis
// main.jsx — ce fichier n'est chargé que par MapView.jsx (onglet Carte, pas
// affiché par défaut), sinon tout le poids de Leaflet se chargerait dès
// l'écran d'accueil qui n'affiche jamais de carte.
import "leaflet/dist/leaflet.css";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

// Vite ne résout pas les chemins d'images par défaut de Leaflet — on les
// réimporte explicitement, sinon les marqueurs s'affichent cassés.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Marqueur rond avec le logo du commerçant, façon TGTG — un simple divIcon
// (pas de fond réseau à charger côté Leaflet) avec l'image en background.
// Repli sur l'initiale du commerce (pas un emoji générique 🥡 partagé par
// tous) si le commerçant n'a pas encore de logo — demandé par
// l'utilisateur : les pins doivent identifier le commerçant au premier
// coup d'œil, même sans photo (cas de tous les commerçants test
// actuellement).
export function merchantMarkerIcon(logoUrl, businessName) {
  const initial = escapeHtml((businessName || "?").trim().charAt(0).toUpperCase());
  const inner = logoUrl
    ? `<div class="merchant-marker-photo" style="background-image:url('${logoUrl}')"></div>`
    : `<div class="merchant-marker-photo merchant-marker-fallback">${initial}</div>`;
  return L.divIcon({
    className: "merchant-marker",
    html: inner,
    iconSize: [42, 42],
    iconAnchor: [21, 42],
    popupAnchor: [0, -40],
  });
}

// Point bleu façon Google Maps/TGTG pour la position de l'utilisateur — pas
// rouge, qui évoque plutôt une alerte/erreur qu'une simple localisation.
export function userLocationIcon() {
  return L.divIcon({
    className: "user-location-marker",
    html: `<div class="user-location-dot"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

// Pastille de regroupement (onglet Parcourir, façon TGTG) quand plusieurs
// commerçants proches fusionnent en un seul indicateur en dézoomant —
// couleurs de marque plutôt que le dégradé vert/jaune par défaut de
// leaflet.markercluster.
export function clusterIcon(count) {
  const size = count >= 100 ? 48 : count >= 10 ? 42 : 36;
  return L.divIcon({
    className: "merchant-cluster",
    html: `<div class="merchant-cluster-badge" style="width:${size}px;height:${size}px;">${count}</div>`,
    iconSize: [size, size],
  });
}
