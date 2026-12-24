import { supabase } from "./supabase";

// Prix réduit = -70% du prix d'origine, arrondi pour finir en ",99 €"
// (effet psychologique classique du commerce — décision explicite de
// l'utilisateur) : le commerçant ne saisit que le prix d'origine, plus
// besoin de calculer le prix réduit lui-même.
export function computeDiscountedCents(originalCents) {
  const raw = originalCents * 0.3;
  const euros = Math.max(1, Math.round(raw / 100));
  return euros * 100 - 1;
}

export async function getMerchantBags(merchantId) {
  const { data, error } = await supabase
    .from("bags")
    .select("*")
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function createBag(
  merchantId,
  {
    title,
    description,
    category,
    subcategory,
    priceCents,
    originalPriceCents,
    quantityTotal,
    pickupStart,
    pickupEnd,
    imageUrl,
    isVegetarian,
    isVegan,
  }
) {
  // .select().single() : le sachet inséré est renvoyé pour être transmis tel
  // quel à notifyNewBag() (voir MerchantDashboard.jsx) sans requête en plus.
  const { data, error } = await supabase
    .from("bags")
    .insert({
      merchant_id: merchantId,
      title,
      description,
      category,
      subcategory: subcategory || null,
      price_cents: priceCents,
      // Optionnel — affiché barré sur la carte publique si renseigné
      // (voir BagCard.jsx), sinon seul le prix réduit s'affiche.
      original_price_cents: originalPriceCents || null,
      quantity_total: quantityTotal,
      quantity_left: quantityTotal,
      pickup_start: pickupStart,
      pickup_end: pickupEnd,
      image_url: imageUrl || null,
      // Filtre "Régime" (Parcourir) — booléens indépendants, voir
      // schema-19-bag-diet-tags.sql.
      is_vegetarian: !!isVegetarian,
      is_vegan: !!isVegan,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function cancelBag(bagId) {
  const { error } = await supabase.from("bags").update({ status: "cancelled" }).eq("id", bagId);
  if (error) throw error;
}

// Même bucket que les photos de profil commerçant (public, déjà autorisé en
// écriture pour tout utilisateur authentifié depuis la Phase 3).
export async function uploadBagPhoto(merchantId, file) {
  const path = `${merchantId}/${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from("bag-photos").upload(path, file);
  if (error) throw error;
  return supabase.storage.from("bag-photos").getPublicUrl(path).data.publicUrl;
}
