import { supabase } from "./supabase";

// Appelle la fonction atomique définie dans db/schema-01-baseline.sql —
// décrémente le stock et génère un code de retrait en une seule transaction,
// protégé contre les accès concurrents (voir le "for update" dans la
// fonction SQL).
export async function reserveBag(bagId, email, quantity) {
  const { data, error } = await supabase.rpc("reserve_bag", {
    p_bag_id: bagId,
    p_email: email,
    p_quantity: quantity,
  });
  if (error) throw error;
  return data?.[0]; // { reservation_id, pickup_code }
}

export async function getReservation(reservationId) {
  const { data, error } = await supabase
    .from("reservations")
    .select("id, pickup_code, payment_status, quantity, bags(title, price_cents)")
    .eq("id", reservationId)
    .single();
  if (error) throw error;
  return data;
}

// Appelé si le client revient sur l'URL d'annulation Stripe (voir App.jsx) —
// filet de sécurité immédiat plutôt que d'attendre l'expiration de la session
// (30 min, voir create-checkout-session) ou le webhook checkout.session.expired.
export async function releaseReservation(reservationId) {
  const { error } = await supabase.rpc("release_reservation", { p_reservation_id: reservationId });
  if (error) throw error;
}
