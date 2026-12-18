import { supabase } from "./supabase";

// Appelle la fonction atomique définie dans db/schema-01-baseline.sql —
// décrémente le stock et génère un code de retrait en une seule transaction,
// protégé contre les accès concurrents (voir le "for update" dans la
// fonction SQL). Pas de paiement à ce stade (Phase 8).
export async function reserveBag(bagId, email, quantity) {
  const { data, error } = await supabase.rpc("reserve_bag", {
    p_bag_id: bagId,
    p_email: email,
    p_quantity: quantity,
  });
  if (error) throw error;
  return data?.[0]; // { reservation_id, pickup_code }
}
