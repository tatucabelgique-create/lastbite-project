import { supabase } from "./supabase";

// Agrégation côté client (comme relief.lu) — pas de fonction SQL dédiée,
// un reduce simple suffit tant que le volume reste modeste.
export async function getMerchantRatings() {
  const { data, error } = await supabase.from("reviews").select("merchant_id, rating");
  if (error) throw error;
  const byMerchant = {};
  for (const r of data || []) {
    const entry = (byMerchant[r.merchant_id] ||= { sum: 0, count: 0 });
    entry.sum += r.rating;
    entry.count += 1;
  }
  const ratings = {};
  for (const [merchantId, { sum, count }] of Object.entries(byMerchant)) {
    ratings[merchantId] = { avg: sum / count, count };
  }
  return ratings;
}

// La policy RLS "author can leave a review on their own reservation" (voir
// db/schema-04-favorites-reviews.sql) est la vraie barrière de sécurité —
// ceci échoue proprement si reservation_id n'appartient pas à l'utilisateur
// connecté.
export async function addReview(reservationId, merchantId, rating, comment) {
  const { error } = await supabase
    .from("reviews")
    .insert({ reservation_id: reservationId, merchant_id: merchantId, rating, comment: comment?.trim() || null });
  if (error) throw error;
}
