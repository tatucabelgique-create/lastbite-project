import { supabase } from "./supabase";

export async function getOwnMerchant(userId) {
  const { data } = await supabase.from("merchants").select("*").eq("id", userId).maybeSingle();
  return data;
}

// Inscription minimale (Phase 6) — pas de vérification manuelle, pas de
// logo/bannière, pas de numéro d'immatriculation pour l'instant, comme la
// toute première version de relief.lu avant ses migrations ultérieures.
export async function registerMerchant(userId, { businessName, country, city }) {
  const { error } = await supabase.from("merchants").insert({
    id: userId,
    business_name: businessName,
    country,
    city,
  });
  if (error) throw error;
}
