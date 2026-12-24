import { supabase } from "./supabase";
import { resizeImageFile } from "./imageResize";

export async function getOwnMerchant(userId) {
  const { data } = await supabase.from("merchants").select("*").eq("id", userId).maybeSingle();
  return data;
}

// Public (policy "anyone can read basic merchant info", schema-01) — sert
// uniquement à calculer si un lieu donné est "couvert" (un commerçant
// vérifié à proximité), pour la waitlist "pas encore dans ma ville".
// Volontairement minimal (juste lat/lng) : pas besoin du reste du profil.
export async function loadVerifiedMerchantLocations() {
  const { data, error } = await supabase.from("merchants").select("lat, lng").eq("verified", true).not("lat", "is", null);
  if (error) throw error;
  return data;
}

// Admin uniquement (voir db/schema-10-admin-verification.sql : policy
// "admin can update any merchant", vérifiée côté serveur — pas besoin de
// re-vérifier ici, un appel par un non-admin échouerait simplement).
export async function listMerchants() {
  const { data, error } = await supabase
    .from("merchants")
    .select("*")
    .not("address", "is", null)
    .order("verified", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function setMerchantVerified(merchantId, verified) {
  const { error } = await supabase.from("merchants").update({ verified }).eq("id", merchantId);
  if (error) throw error;
}

// Inscription — vérification manuelle (admin) requise avant de pouvoir
// publier un sachet (voir db/schema-10-admin-verification.sql).
export async function registerMerchant(
  userId,
  { businessName, country, address, postalCode, city, phone, registrationNumber, email, lat, lng }
) {
  const row = {
    id: userId,
    business_name: businessName,
    country,
    address,
    postal_code: postalCode,
    city,
    phone,
    registration_number: registrationNumber,
    // Dupliqué depuis auth.users (voir db/schema-07-merchant-email.sql) —
    // même raison que relief.lu : auth.users n'est pas accessible via
    // l'API publique, nécessaire pour un futur écran admin.
    email,
  };
  // lat/lng seulement si le géocodage a réussi (voir geocodeAddress, non
  // bloquant) — même logique que relief.lu : ne jamais écraser par du vide,
  // ici il n'y a simplement rien à écraser puisque l'inscription est unique.
  if (lat != null && lng != null) {
    row.lat = lat;
    row.lng = lng;
  }
  const { error } = await supabase.from("merchants").insert(row);
  if (error) throw error;
}

// Réutilise le bucket "bag-photos" (déjà public, déjà ouvert en écriture
// aux commerçants connectés) plutôt que d'en créer un dédié — même pattern
// que relief.lu.
export async function uploadMerchantLogo(userId, file) {
  file = await resizeImageFile(file, { maxDimension: 512, keepTransparency: true });
  const path = `${userId}/logo-${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from("bag-photos").upload(path, file);
  if (error) throw error;
  const logo_url = supabase.storage.from("bag-photos").getPublicUrl(path).data.publicUrl;
  const { error: updateError } = await supabase.from("merchants").update({ logo_url }).eq("id", userId);
  if (updateError) throw updateError;
  return logo_url;
}

// Photo de fond par défaut des sachets de ce commerçant — utilisée en repli
// par BagCard.jsx quand bag.image_url est vide (voir App.jsx qui la
// sélectionne désormais dans la requête des sachets).
export async function uploadMerchantBanner(userId, file) {
  file = await resizeImageFile(file);
  const path = `${userId}/banner-${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from("bag-photos").upload(path, file);
  if (error) throw error;
  const banner_url = supabase.storage.from("bag-photos").getPublicUrl(path).data.publicUrl;
  const { error: updateError } = await supabase.from("merchants").update({ banner_url }).eq("id", userId);
  if (updateError) throw updateError;
  return banner_url;
}
