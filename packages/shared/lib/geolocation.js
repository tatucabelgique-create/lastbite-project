// Géocodage et distance — choix validé (Phase 5, option 1) : texte libre +
// géocodage plutôt qu'une liste de villes fermée, puisque LastBite couvre
// 3 pays (BE/FR/DE) et non un seul comme relief.lu.

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Géocodage via Photon (komoot.io, données OpenStreetMap) — CORS activé,
// utilisable directement depuis le navigateur (contrairement à Nominatim,
// réservé au géocodage serveur-side de l'adresse d'un commerçant à
// l'inscription, Phase 6 — voir le commentaire dans geocodeAddress ci-dessous
// sur les pièges spécifiques à chaque pays déjà rencontrés sur relief.lu).
// Pas de biais géographique fixe ici (relief.lu centre sur le Luxembourg) —
// LastBite couvre 3 pays, un centrage unique n'aurait pas de sens.
export async function searchPlaces(query) {
  if (!query?.trim()) return [];
  try {
    const res = await fetch(`https://photon.komoot.io/api/?limit=5&lang=fr&q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return (data.features || [])
      .map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties || {};
        const label = [p.name, p.city && p.city !== p.name ? p.city : null, p.country].filter(Boolean).join(", ");
        return label ? { label, lat, lng } : null;
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// Même service Photon que searchPlaces ci-dessus, mais pour "Recommander un
// commerce" (onglet Profil) : on a besoin du nom du commerce ET de son
// adresse complète séparément (pas un label combiné), pour les afficher sur
// 2 lignes distinctes comme la capture TGTG fournie par l'utilisateur. Pas
// de numéro de téléphone disponible via Photon/OpenStreetMap (contrairement
// à Google Places, utilisé par TGTG) — volontairement absent plutôt
// qu'inventé.
export async function searchBusinesses(query) {
  if (!query?.trim()) return [];
  try {
    const res = await fetch(`https://photon.komoot.io/api/?limit=5&lang=fr&q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return (data.features || [])
      .map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties || {};
        if (!p.name) return null;
        const street = [p.street, p.housenumber].filter(Boolean).join(" ");
        const address = [street, p.postcode, p.city, p.country].filter(Boolean).join(", ");
        return { name: p.name, address, lat, lng };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// Position actuelle du navigateur + nom lisible (reverse-geocodage Photon,
// même service CORS-friendly que searchPlaces ci-dessus) — pattern repris
// de relief-project/src/lib/geolocation.js (locate()/reverseGeocode()).
export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&lang=fr`);
    const data = await res.json();
    const p = data.features?.[0]?.properties;
    if (!p) return null;
    return [p.name, p.name !== p.city ? p.city : null].filter(Boolean).join(", ") || null;
  } catch {
    return null;
  }
}

export function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => reject(new Error("denied")),
      { timeout: 8000 }
    );
  });
}

// Géocodage de l'adresse d'un commerçant à l'inscription (Nominatim, pas
// Photon — usage ponctuel, pas interactif). Restreint au pays du commerçant
// (countrycodes) pour éviter un mauvais pays — relief.lu s'est fait avoir
// une fois par une rue au nom générique géocodée dans le mauvais pays sans
// aucune erreur remontée. ATTENTION, à vérifier en conditions réelles avant
// la Phase 6 : relief.lu a aussi découvert que Nominatim rejette certains
// formats de code postal locaux (ex. le préfixe "L-" luxembourgeois) et
// certains noms de ville avec suffixe administratif — tester avec de vraies
// adresses belges/françaises/allemandes avant de faire confiance à ce code,
// ne pas supposer qu'il n'y a pas d'équivalent BE/FR/DE à ces pièges.
export async function geocodeAddress(address, postalCode, city, countryCode) {
  const query = [address, postalCode, city].filter(Boolean).join(", ");
  if (!query) return null;
  const cc = countryCode?.toLowerCase();
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1${cc ? `&countrycodes=${cc}` : ""}&q=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const results = await res.json();
    if (!results?.length) return null;
    return { lat: parseFloat(results[0].lat), lng: parseFloat(results[0].lon) };
  } catch {
    return null;
  }
}
